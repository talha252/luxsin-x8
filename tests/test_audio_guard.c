#include "audio_guard.h"
#define CHECK(x) do { if (!(x)) return __LINE__; } while (0)

static const int32_t caps[X8_ROUTE_COUNT] = {-510,-520,-530,-310,-320,-330};
static const X8AudioTarget hp = {X8_HP_44, X8_PCM_EQ, -600};
static const X8AudioTarget line = {X8_LINE_XLR, X8_PCM_EQ, -600};
static const X8AudioProof ok = {true,true,true};

static uint32_t ready(X8AudioGuard *g, X8AudioTarget t, uint32_t now)
{
    uint32_t req = x8_audio_request(g,t,now);
    if (!req || x8_audio_permitted(g)) return 0;
    uint32_t change = x8_audio_mute_ack(g,req,ok,now);
    if (!change || change == req || x8_audio_permitted(g)) return 0;
    uint32_t user = x8_audio_route_ack(g,change,t,ok,now);
    return user != change && !x8_audio_permitted(g) ? user : 0;
}

int audio_selftest(void)
{
    X8AudioGuard g;
    g.ticket=0;
    CHECK(!x8_audio_permitted(0) && !x8_audio_request(0,hp,0));
    for (int b=X8_AUDIO_UNKNOWN; b<=X8_AUDIO_RESCUE; ++b) {
        CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
        uint32_t user=ready(&g,hp,0);
        CHECK(x8_audio_unmute(&g,user,hp,ok,0));
        CHECK(!x8_audio_boot(&g,(X8AudioBoot)b,caps));
        x8_audio_mute(&g);
        CHECK(!x8_audio_request(&g,hp,0) && !x8_audio_permitted(&g));
    }
    CHECK(!x8_audio_boot(&g,X8_AUDIO_CONFIRMED,0));
    int32_t mixed[X8_ROUTE_COUNT];
    for (unsigned i=0;i<X8_ROUTE_COUNT;i++) mixed[i]=caps[i];
    mixed[X8_LINE_BOTH]=-310;
    CHECK(!x8_audio_boot(&g,X8_AUDIO_CONFIRMED,mixed));
    mixed[X8_LINE_BOTH]=-320;
    mixed[X8_HP_44]=0;
    CHECK(!x8_audio_boot(&g,X8_AUDIO_CONFIRMED,mixed));
    CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
    for (unsigned r=0; r<X8_ROUTE_COUNT; ++r) {
        for (unsigned p=X8_PCM_EQ; p<=X8_DIRECT; ++p) {
            X8AudioTarget t = {(X8AudioRoute)r,(X8AudioPath)p,caps[r]};
            uint32_t user=ready(&g,t,0);
            CHECK(x8_audio_unmute(&g,user,t,ok,0) && x8_audio_permitted(&g));
            static const int32_t bad[]={0,1,INT32_MAX,INT32_MIN,-1201};
            t.level_tenths_db++;
            CHECK(!x8_audio_request(&g,t,0) && !x8_audio_permitted(&g));
            for (unsigned i=0;i<sizeof bad/sizeof bad[0];i++) {
                t.level_tenths_db=bad[i];
                CHECK(!x8_audio_request(&g,t,0));
            }
        }
    }
    X8AudioTarget wrong=hp;
    wrong.path=X8_PATH_UNKNOWN;
    CHECK(!x8_audio_request(&g,wrong,0));
    wrong.route=X8_ROUTE_COUNT;
    wrong.path=X8_DIRECT;
    CHECK(!x8_audio_request(&g,wrong,0));

    /* Out-of-order, duplicate, superseded and cross-boot receipts. */
    uint32_t old=ready(&g,line,1);
    CHECK(old && x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
    uint32_t stale=x8_audio_request(&g,line,1);
    uint32_t req=x8_audio_request(&g,hp,2);
    CHECK(req && !x8_audio_mute_ack(&g,stale,ok,2));
    CHECK(!x8_audio_route_ack(&g,req,hp,ok,2));
    CHECK(!x8_audio_unmute(&g,req,hp,ok,2));
    uint32_t change=x8_audio_mute_ack(&g,req,ok,3);
    CHECK(change && !x8_audio_mute_ack(&g,req,ok,3));
    CHECK(!x8_audio_route_ack(&g,req,hp,ok,3));
    uint32_t user=x8_audio_route_ack(&g,change,hp,ok,4);
    CHECK(user && !x8_audio_route_ack(&g,change,hp,ok,4));
    CHECK(!x8_audio_unmute(&g,old,hp,ok,5));
    CHECK(!x8_audio_unmute(&g,change,hp,ok,5));
    CHECK(x8_audio_unmute(&g,user,hp,ok,6));
    CHECK(!x8_audio_unmute(&g,user,hp,ok,6));
    X8AudioProof lost={false,true,true};
    CHECK(!x8_audio_mute_ack(&g,stale,lost,6) && !x8_audio_permitted(&g));
    CHECK(g.state==X8_BLOCKED && !x8_audio_request(&g,hp,6));

    /* All seven incomplete proofs at all three decision boundaries. */
    for (unsigned i=0;i<7;i++) {
        X8AudioProof bad={(i&1u)!=0,(i&2u)!=0,(i&4u)!=0};
        CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
        req=x8_audio_request(&g,hp,0);
        CHECK(!x8_audio_mute_ack(&g,req,bad,0) && g.state==X8_BLOCKED);
        CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
        req=x8_audio_request(&g,hp,0);
        change=x8_audio_mute_ack(&g,req,ok,0);
        CHECK(!x8_audio_route_ack(&g,change,hp,bad,0) && g.state==X8_BLOCKED);
        CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
        user=ready(&g,hp,0);
        CHECK(!x8_audio_unmute(&g,user,hp,bad,0) && g.state==X8_BLOCKED);
    }
    for (unsigned i=0;i<3;i++) {
        wrong=hp;
        if (i==0) wrong.route=X8_LINE_XLR;
        if (i==1) wrong.path=X8_DIRECT;
        if (i==2) wrong.level_tenths_db--;
        CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
        req=x8_audio_request(&g,hp,0);
        change=x8_audio_mute_ack(&g,req,ok,0);
        CHECK(!x8_audio_route_ack(&g,change,wrong,ok,0) && g.state==X8_BLOCKED);
        CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
        user=ready(&g,hp,0);
        CHECK(!x8_audio_unmute(&g,user,wrong,ok,0) && g.state==X8_BLOCKED);
        CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
        user=ready(&g,hp,0);
        CHECK(x8_audio_unmute(&g,user,hp,ok,0));
        CHECK(!x8_audio_monitor(&g,user,i==0?wrong:hp,i!=1,i!=2,1));
        CHECK(!x8_audio_permitted(&g));
    }
    const uint32_t start=UINT32_MAX-20u;
    CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
    req=x8_audio_request(&g,hp,start);
    CHECK(!x8_audio_mute_ack(&g,req,ok,start+X8_ACK_MS) && g.state==X8_BLOCKED);
    CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
    req=x8_audio_request(&g,hp,start);
    change=x8_audio_mute_ack(&g,req,ok,start+X8_ACK_MS-1);
    CHECK(change && !x8_audio_route_ack(&g,change,hp,ok,start+2*X8_ACK_MS-1));
    CHECK(g.state==X8_BLOCKED);
    CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
    user=ready(&g,hp,start);
    CHECK(!x8_audio_unmute(&g,user,hp,ok,start+X8_READY_MS) && g.state==X8_MUTED);
    user=ready(&g,hp,start);
    CHECK(x8_audio_unmute(&g,user,hp,ok,start+1));
    CHECK(x8_audio_monitor(&g,user,hp,true,true,start+X8_WATCH_MS));
    CHECK(!x8_audio_monitor(&g,old,hp,true,true,start+X8_WATCH_MS+1));
    x8_audio_tick(&g,start+2*X8_WATCH_MS);
    CHECK(!x8_audio_permitted(&g) && g.state==X8_BLOCKED);
    CHECK(x8_audio_boot(&g,X8_AUDIO_CONFIRMED,caps));
    g.ticket=UINT32_MAX-3;
    user=ready(&g,hp,0);
    CHECK(user==UINT32_MAX && x8_audio_unmute(&g,user,hp,ok,0));
    x8_audio_mute(&g);
    CHECK(!x8_audio_unmute(&g,user,hp,ok,0));
    CHECK(!x8_audio_request(&g,hp,0) && g.state==X8_BLOCKED);
    return 0;
}

#ifndef LAB_EMULATED
#include <stdio.h>
int main(void)
{
    int failed=audio_selftest();
    if (failed) {
        fprintf(stderr,"Audio test failed at line %d\n",failed);
        return 1;
    }
    puts("PASS  6 routes x 2 paths, 21 incomplete proofs, stale tickets, deadlines and monitoring");
    return 0;
}
#endif
