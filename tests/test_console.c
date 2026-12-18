#include "supervisor.h"
void init(void);
uint32_t read(uint32_t field);
int can(uint32_t action);
int act(uint32_t action);
#define CHECK(x) do { if (!(x)) return __LINE__; } while (0)
int console_selftest(void)
{
    init();
    CHECK(read(2)==LAB_A && !act(10) && !can(3));
    CHECK(act(2) && act(4) && act(1) && act(3));
    CHECK(read(0)==LAB_RUNNING && read(1)==LAB_A && read(5)==0);
    init();
    CHECK(act(2) && act(3) && read(0)==LAB_RESTART_REQUIRED && !act(7));
    CHECK(read(2)==LAB_B && read(7)==30000);
    CHECK(act(1) && act(4) && act(1) && act(3));
    CHECK(read(0)==LAB_RUNNING && read(1)==LAB_A && read(5)==2 && !can(2));
    CHECK(act(1) && act(5) && act(1) && read(2)==LAB_RESCUE && read(5)==3);
    CHECK(read(0)==LAB_SAFE && !act(7));
    init();
    CHECK(act(1) && act(3) && act(7) && act(11) && !act(8) && !act(10));
    CHECK(read(3)==X8_BLOCKED && read(7)==3250);
    init();
    CHECK(act(1) && act(3) && act(7) && !act(9) && act(8) && act(9));
    CHECK(read(3)==X8_READY && act(10) && read(3)==X8_PERMITTED);
    CHECK(act(12) && read(3)==X8_BLOCKED && !act(10));
    CHECK(act(6) && read(0)==LAB_SAFE && !act(3));
    CHECK(!act(500) && !can(0));
    init();
    CHECK(act(2) && act(3) && act(13));
    CHECK(read(0)==LAB_SAFE && read(6)==LAB_DSP_MISMATCH && read(2)==LAB_RESCUE);
    CHECK(read(3)==X8_BLOCKED && !can(7) && !act(2));
    return 0;
}
#ifndef LAB_EMULATED
#include <stdio.h>
int main(void)
{
    int err=console_selftest();
    if (err) { fprintf(stderr,"Console failed at line %d\n",err); return 1; }
    puts("PASS  Console scenarios, double failure, blocked commands, clock loss and rescue");
    return 0;
}
#endif
