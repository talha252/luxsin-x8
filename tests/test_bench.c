#include "persist.h"
#include "ram_probe.h"
int event(uint32_t);
int profile(uint32_t,int32_t,int32_t,uint32_t);
int input_format(uint32_t,uint32_t);
int fresh(void);
int reload(void);
uint8_t *storage(void);
uint16_t *ram_frame(void);
int32_t value(unsigned);
int rehearse(uint32_t);
#define OK(cond) do { if(!(cond))return __LINE__; } while(0)
int bench_selftest(void)
{
    OK(fresh()&&event(1)&&event(2)&&value(3)==X8_MUTED);
    OK(!event(19)&&!ram_frame());
    for(unsigned r=0;r<X8_ROUTE_COUNT;r++){
        OK(profile(r,-700-(int32_t)r,-540,LAB_SAVE_ALL)==1);
        OK(event(8)&&!event(11)&&event(9)&&event(10)&&event(11)&&event(15));
        OK(value(3)==X8_PERMITTED);
        OK(input_format(1,3)&&value(3)==X8_MUTED&&!event(11));
        OK(!input_format(3,3)&&event(8)&&event(9)&&event(10)&&event(11));
        OK(event(1)&&event(2)&&value(3)==X8_MUTED&&value(9)==(int32_t)r);
    }
    OK(!profile(5,-600,-300,LAB_SAVE_ALL));
    OK(profile(0,-810,-550,LAB_SAVE_COMMIT-1)==2 && value(20)==-700);
    OK(value(3)==X8_BLOCKED&&!event(11)&&event(1)&&event(2));
    OK(profile(0,-810,-550,LAB_SAVE_COMMIT)==2 && value(20)==-810);
    OK(event(1)&&event(2)&&event(8)&&event(9)&&event(16)&&value(3)==X8_BLOCKED);
    OK(event(1)&&event(2)&&event(3)&&!profile(1,-760,-510,LAB_SAVE_ALL));
    OK(event(17)&&event(4)&&reload()&&event(1)&&event(2)&&value(1)==LAB_A);
    OK(event(3)&&event(2)&&value(0)==LAB_RESTART_REQUIRED);
    OK(event(1)&&event(4)&&reload()&&event(1)&&event(2)&&value(1)==LAB_A);
    OK(value(5)==2&&value(3)==X8_MUTED&&value(20)==-810);
    OK(event(1)&&event(5)&&event(1)&&value(5)==3&&value(1)==LAB_RESCUE);
    uint8_t snapshot[LAB_JOURNAL_BYTES];
    for(unsigned i=0;i<LAB_JOURNAL_BYTES;i++)snapshot[i]=storage()[i];
    OK(event(24)&&value(17)==RAM_DENIED&&!ram_frame());
    OK(event(19)&&value(17)==RAM_RUNNING&&!event(8)&&!event(11));
    OK(!profile(1,-780,-510,LAB_SAVE_ALL)&&!input_format(1,0));
    OK(event(20)&&event(20)&&event(20)&&value(17)==RAM_PASSED);
    OK(value(18)==3000&&ram_frame()&&value(3)==X8_BLOCKED);
    OK(event(21)&&value(17)==RAM_PROOF_LOST&&!ram_frame());
    OK(event(19)&&event(22)&&value(17)==RAM_TIMEOUT&&!ram_frame());
    for(unsigned steps=0;steps<5;steps++){
        OK(event(19));
        for(unsigned i=0;i<steps;i++)OK(event(20));
        OK(event(23)&&value(17)==RAM_POWER_LOSS&&!event(20)&&!ram_frame());
        OK(value(3)==X8_BLOCKED&&value(5)==3&&value(20)==-810);
        for(unsigned i=0;i<LAB_JOURNAL_BYTES;i++)OK(snapshot[i]==storage()[i]);
    }
    OK(event(19)&&reload()&&value(17)==RAM_OFF&&!ram_frame());
    OK(event(1)&&value(5)==3&&value(1)==LAB_RESCUE&&value(3)==X8_BLOCKED);
    OK(fresh()&&event(7)&&value(0)==LAB_SAFE&&event(18)&&event(2));
    OK(event(8)&&event(12)&&value(3)==X8_BLOCKED);
    OK(fresh());storage()[0]^=1;
    OK(!reload()&&!event(1)&&!event(11)&&value(13)==0&&value(3)==X8_BLOCKED);
    OK(rehearse(3)==1 && value(13)==0);
    OK(rehearse(0)==0 && value(5)==3 && value(17)==RAM_OFF);
    OK(value(3)==X8_BLOCKED && value(1)==LAB_RESCUE && !event(11));
    OK(rehearse(1)==-4 && value(17)==RAM_PROOF_LOST && !ram_frame());
    OK(value(3)==X8_BLOCKED && value(5)==3 && !event(11));
    OK(rehearse(2)==-6 && value(13)==0 && !event(1) && !event(19));
    OK(value(3)==X8_BLOCKED && !event(11));
    return 0;
}
#ifndef LAB_EMULATED
#include <stdio.h>
int main(void){
    int e=bench_selftest();
    if(e){fprintf(stderr,"Bench failure at line %d\n",e);return 1;}
    puts("PASS  integrated journal, six outputs, rollback, corruption and isolated RAM rescue across five power cuts");
    puts("PASS  six cold-start checks, RGB565 at 59/60/61 s, late inhibit loss and unreadable journal");
    return 0;
}
#endif
