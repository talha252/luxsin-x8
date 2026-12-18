#include "panel.h"
#include "uptime.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

enum { PAD = 13, PITCH = X8_WIDTH+PAD, SENTINEL = 0xaaaa };
static uint16_t frame[X8_HEIGHT+2][PITCH];
static uint16_t flat[X8_HEIGHT][X8_WIDTH];

static void check_borders(void)
{
    for (int i=0;i<PITCH;i++) {
        assert(frame[0][i] == SENTINEL);
        assert(frame[X8_HEIGHT+1][i] == SENTINEL);
    }
    for (int i=1;i<=X8_HEIGHT;i++)
        for (int j=X8_WIDTH;j<PITCH;j++)
            assert(frame[i][j] == SENTINEL);
}

int main(void)
{
    memset(frame,0xaa,sizeof frame);
    uint16_t *base = &frame[1][0];
    assert(x8_render(NULL,PITCH,X8_HEIGHT,0) < 0);
    assert(x8_render(base,X8_WIDTH-1,X8_HEIGHT,0) < 0);
    assert(x8_render(base,PITCH,X8_HEIGHT-1,0) < 0);
    assert(x8_render(base,UINT32_MAX,X8_HEIGHT,0) < 0);
    assert(frame[1][0] == SENTINEL);
    const uint32_t cases[] = {0,1,9,10,59,60,61,3599,3600,3661,45296,359999,360000,UINT32_MAX};
    for (unsigned n=0; n<sizeof cases / sizeof cases[0]; n++) {
        uint32_t t = cases[n];
        assert(x8_render(base,PITCH,X8_HEIGHT,t)==0);
        check_borders();
        assert(x8_render(&flat[0][0],X8_WIDTH,X8_HEIGHT,t % 360000u)==0);
        for (int y=0;y<X8_HEIGHT;y++)
            assert(memcmp(frame[y+1],flat[y],sizeof flat[y])==0);
        for (int i=0;i<60;i++)
            assert(flat[436][64+14*i] == (i <= (int)(t%60u) ? 0xfcc6 : 0x21a7));
        assert(x8_render(&flat[0][0],X8_WIDTH,X8_HEIGHT,(t%360000u)+1)==0);
        int changed = 0;
        for (int y=182;y<340;y++)
            changed |= memcmp(frame[y+1],flat[y],sizeof flat[y])!=0;
        assert(changed);
    }
    X8Timer ticker = {0};
    assert(x8_tick(NULL,0,base,PITCH,X8_HEIGHT)==-1);
    assert(x8_tick(&ticker,0,NULL,PITCH,X8_HEIGHT)==-1 && !ticker.started);
    assert(x8_tick(&ticker,UINT32_MAX-499u,base,PITCH,X8_HEIGHT)==1);
    assert(x8_tick(&ticker,499,base,PITCH,X8_HEIGHT)==0 && ticker.remainder_ms==999);
    assert(x8_tick(&ticker,500,base,PITCH,X8_HEIGHT)==1 && ticker.seconds==1);
    assert(x8_tick(&ticker,60751,base,PITCH,X8_HEIGHT)==1 && ticker.seconds==61);
    assert(x8_tick(&ticker,359999500u,base,PITCH,X8_HEIGHT)==1 && ticker.seconds==0);
    check_borders();
    puts("Display tests passed, including padded rows, tick wrap and 100-hour rollover.");
    return 0;
}
