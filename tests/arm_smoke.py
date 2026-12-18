"""Run a recovery self-test and compare emulated display frames against a host.

Run with Python 3, a native C compiler, Zig 0.14.1, unicorn 2.1.4 and
pyelftools 0.32. All addresses below are private Unicorn virtual memory.
This emulates our code without an X8 board, bootloader or peripheral model.
"""

import argparse
import ctypes as ct
import hashlib
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from elftools.elf.elffile import ELFFile
from unicorn import Uc, UC_ARCH_ARM, UC_MODE_ARM, UC_PROT_READ, UC_PROT_WRITE, UC_PROT_EXEC
from unicorn import arm_const as arm

SOURCE = Path(__file__).resolve().parents[1] / "src" / "panel.c"
W, H = 960, 480
START_MS = 0xffffff00
TIMES_MS = (0, 250, 999, 1000, 59000, 59999, 60000, 3599999, 3600000,
            3661000, 359999000, 360000000)
SIZE = W * H * 2
FRAME, STACK, STOP = 0x2000000, 0x3000000, 0x4000000
STACK_SIZE = 0x10000
PAGE = 4096


def host_reference(directory):
    lib = directory / "native.so"
    subprocess.run([os.environ.get("CC", "cc"), "-std=c11", "-O2", "-fPIC",
                    "-shared", str(SOURCE), "-o", str(lib)], check=True)
    render = ct.CDLL(str(lib)).x8_render
    render.argtypes = [ct.POINTER(ct.c_uint16), ct.c_uint32, ct.c_uint32, ct.c_uint32]
    render.restype = ct.c_int
    def frame_at(seconds):
        frame = (ct.c_uint16 * (W * H))()
        if render(frame, W, H, seconds) != 0:
            raise RuntimeError("Native render failed")
        if sys.byteorder == "big":
            return b"".join(pixel.to_bytes(2, "little") for pixel in frame)
        return bytes(frame)
    return frame_at


def lab_vm(directory, zig, name, sources):
    program = directory / (name + ".elf")
    subprocess.run([zig, "cc", "-target", "arm-freestanding-eabi", "-mcpu=arm926ej_s",
                    "-marm", "-std=c11", "-Os", "-ffreestanding", "-fno-builtin",
                    "-fno-stack-protector", "-fno-unwind-tables",
                    "-fno-asynchronous-unwind-tables", "-nostdlib",
                    "-DLAB_EMULATED", "-I", str(SOURCE.parent),
                    "-Wl,-e," + name, *map(str, sources),
                    "-o", str(program)], check=True)
    vm = Uc(UC_ARCH_ARM, UC_MODE_ARM)
    vm.ctl_set_cpu_model(arm.UC_CPU_ARM_926)
    # Map the temporary ELF produced above. There is no external image input.
    with program.open("rb") as stream:
        elf = ELFFile(stream)
        entry = elf.header.e_entry
        pages = {}
        for seg in elf.iter_segments():
            if seg["p_type"] != "PT_LOAD" or not seg["p_memsz"]:
                continue
            base, flags = seg["p_vaddr"], seg["p_flags"]
            access = UC_PROT_READ
            if flags & 1:
                access |= UC_PROT_EXEC
            if flags & 2:
                access |= UC_PROT_WRITE
            for page in range(base - base % PAGE, base + seg["p_memsz"], PAGE):
                if page not in pages:
                    vm.mem_map(page, PAGE)
                pages[page] = pages.get(page, 0) | access
            vm.mem_write(base, seg.data())
        for page, access in pages.items():
            vm.mem_protect(page, PAGE, access)
    vm.mem_map(STACK, STACK_SIZE, UC_PROT_READ | UC_PROT_WRITE)
    vm.mem_map(STOP, PAGE, UC_PROT_EXEC)
    return vm, entry


def policy_check(directory, zig, name, modules, testcase):
    sources = [SOURCE.with_name(m + ".c") for m in modules]
    if name in ("console","bench","display","startup"):
        sources.append(SOURCE.parents[1] / "tools" / (name+".c"))
    sources.append(Path(__file__).with_name(testcase + ".c"))
    vm, entry = lab_vm(directory, zig, name + "_selftest", sources)
    vm.reg_write(arm.UC_ARM_REG_SP, STACK+STACK_SIZE)
    vm.reg_write(arm.UC_ARM_REG_LR, STOP)
    vm.emu_start(entry, STOP, timeout=10_000_000, count=100_000_000)
    if vm.reg_read(arm.UC_ARM_REG_PC) != STOP:
        raise RuntimeError(f"Arm {name} check did not return")
    result = vm.reg_read(arm.UC_ARM_REG_R0)
    if result:
        raise RuntimeError(f"Arm {name} self-test failed at line {result}")
    print(f"PASS  Arm926 {testcase} (simulated)")


def arm_worker(directory, zig):
    vm, entry = lab_vm(directory, zig, "x8_tick", [SOURCE, SOURCE.with_name("uptime.c")])
    vm.mem_map(FRAME, SIZE, UC_PROT_READ | UC_PROT_WRITE)
    state = STACK - PAGE
    vm.mem_map(state, PAGE, UC_PROT_READ | UC_PROT_WRITE)
    sp = STACK + STACK_SIZE - 8

    def tick(elapsed):
        # AAPCS32 passes the fifth argument on an 8-byte aligned stack.
        vm.reg_write(arm.UC_ARM_REG_SP, sp)
        vm.mem_write(sp, H.to_bytes(4,"little"))
        vm.reg_write(arm.UC_ARM_REG_LR, STOP)
        now = (START_MS + elapsed) & 0xffffffff
        for reg, value in zip((arm.UC_ARM_REG_R0, arm.UC_ARM_REG_R1,
                               arm.UC_ARM_REG_R2, arm.UC_ARM_REG_R3),
                              (state, now, FRAME, W)):
            vm.reg_write(reg, value)
        vm.emu_start(entry, STOP, timeout=10_000_000, count=100_000_000)
        if vm.reg_read(arm.UC_ARM_REG_PC) != STOP or vm.reg_read(arm.UC_ARM_REG_SP) != sp:
            raise RuntimeError("Arm worker failed to return correctly")
        return vm.reg_read(arm.UC_ARM_REG_R0), bytes(vm.mem_read(FRAME, SIZE))
    return tick


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--zig", default="zig", help="Path to Zig 0.14.1")
    args = parser.parse_args()
    with TemporaryDirectory(prefix="panel-test-") as tmp:
        for name, modules, test in [
                ("lab", ["recovery","audio_guard"], "recovery_cases"),
                ("detect", ["detect"], "test_detect"),
                ("audio", ["audio_guard"], "test_audio_guard"),
                ("supervisor", ["supervisor","recovery","audio_guard"], "test_supervisor"),
                ("persist", ["supervisor","recovery","audio_guard","persist"], "test_persist"),
                ("ram", ["supervisor","recovery","audio_guard","persist","ram_probe"], "test_ram_probe"),
                ("bench", ["supervisor","recovery","audio_guard","persist","ram_probe","panel"], "test_bench"),
                ("cold", ["supervisor","recovery","audio_guard","persist","cold_start"], "test_cold"),
                ("startup", ["supervisor","recovery","audio_guard","persist","cold_start","startup"], "test_startup"),
                ("display", ["supervisor","recovery","audio_guard","persist","ram_probe","panel","display_port","cold_start"], "test_display"),
                ("console", ["supervisor","recovery","audio_guard"], "test_console")]:
            policy_check(Path(tmp), args.zig, name, modules, test)
        render = host_reference(Path(tmp))
        tick = arm_worker(Path(tmp), args.zig)
        last = None
        for ms in TIMES_MS:
            secs = (ms // 1000) % 360000
            status, emulated = tick(ms)
            if status != int(last != secs):
                raise RuntimeError(f"Wrong redraw flag at {ms} ms")
            last = secs
            native = render(secs)
            if native != emulated or native == native[:2] * (W * H):
                raise RuntimeError(f"Frame mismatch or empty image at {ms} ms")
            print(f"{ms:>9} ms  draw={status}  {hashlib.sha256(native).hexdigest()}")
    print(f"PASS  {len(TIMES_MS)} Arm926 ticks match native frames, {W}x{H} RGB565 LE.")


if __name__ == "__main__":
    main()
