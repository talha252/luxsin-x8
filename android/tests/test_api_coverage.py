"""Check the published X8 setting and status vocabulary against the actual app.

This is a registry consistency test. Run ControlTest, StatusFieldsTest and
ui_advanced.py as well to exercise guards, decoding and button behavior.
"""
from pathlib import Path
import argparse
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
JAVA = ROOT / 'src/com/lab/x8'
CLIENT = (JAVA/'X8Client.java').read_text()
PROTOCOL = (JAVA/'X8Protocol.java').read_text()
UI = (ROOT/'assets/controls.js').read_text()
COMMON_SETTINGS = set("""
volume input output language screenLight vu sleep screenOff buttonLight pcm
dreMode dacGain xlr soundStep balance autoHome knob_breathlight dacVolumeDirect
dacImpedance vuSensor hdmimutepolar hdmiType led_enable led_red led_green led_blue
uac_ver dsp_enable audio_enable crossfeed_value crossfeed_enable effect_value
effect_enable width_enable width_value color_enable color_bass_gain color_mid_gain
color_treble_gain loudness_enable loudness_bass_gain loudness_threshold_gain
loudness_treble_gain peqSelect peqEnable
""".split())
WRITES = COMMON_SETTINGS | {'bt_next','bt_play','buttonShort','bootSound','power'}
STATUS = COMMON_SETTINGS | set("""
device version mac audioFormat msgCount vu_count scene_enable scene_value bt_status
bt_srcname bt_title bt_artist
""".split())
SPECIAL = {'volume','peqSelect'}
ADVANCED = set("""
output dacGain dacVolumeDirect dacImpedance xlr hdmimutepolar hdmiType uac_ver
buttonShort bootSound power
""".split())


class Coverage(unittest.TestCase):
    def test_writes(self):
        self.assertEqual(len(WRITES),50)
        controls = CLIENT.split('private enum Control {')[1].split(';')[0]
        rows = re.findall(r'(\w+)\((-?\d+),(-?\d+)(,true)?\)', controls)
        native = {key:(int(lo),int(hi)) for key,lo,hi,_ in rows}
        self.assertEqual(set(native), WRITES - SPECIAL)
        self.assertEqual({key for key,_,_,guard in rows if guard}, ADVANCED)
        ranges = UI.split('const ranges={')[1].split('};')[0]
        choices = {key:(int(lo),int(hi)) for key,lo,hi in re.findall(r'(\w+):\[(-?\d+),(-?\d+)\]',ranges)}
        self.assertEqual(native, choices)
        groups = UI.split('const groups={')[1].split('};')[0]
        visible = re.findall(r"'(\w+)'",groups)
        self.assertCountEqual(visible, native.keys())
        for key in SPECIAL:
            self.assertIn('action=setting&'+key+'=', CLIENT)
        self.assertIn('action=setting&peqEnable=1', CLIENT)
        self.assertEqual(choices['input'],(0,5))
        self.assertEqual(choices['power'],(0,0))

    def test_reads(self):
        self.assertEqual(len(STATUS),57)
        for name in STATUS:
            self.assertIn('"'+name+'"', CLIENT if name=='mac' else PROTOCOL)
        self.assertNotIn('out.put("mac"',PROTOCOL)
        for path in ['action=syncData','action=syncPeq','action=sync"','action=getId',
                     '/msgCount','/msgAdd','/public/','/dev/info.cgi"']:
            self.assertIn(path,CLIENT)
        self.assertIn('Uri.parse("http://" + host + "/")',(JAVA/'MainActivity.java').read_text())

    def test_vendor_tables(self):
        if not api:
            self.skipTest('Optional local reference not provided')
        spec = api.read_text()
        for heading,keys in [('Common Status Fields',STATUS),('Writable GET Parameters',WRITES)]:
            table=spec.split('## '+heading,1)[1].split('\n## ',1)[0]
            names=re.findall(r'^\|\s*' + chr(96) + r'(\w+)' + chr(96),table,re.M)
            self.assertCountEqual(names,keys)


api = None
if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--api',type=Path,help='Downloaded Luxsin X8 API Markdown file')
    args,other=parser.parse_known_args()
    api = args.api
    unittest.main(argv=['coverage',*other])
