/* Host only. Render a timestamp to a portable pixmap for visual checks. */
#include "panel.h"
#include <errno.h>
#include <stdio.h>
#include <stdlib.h>

static uint16_t pixels[X8_WIDTH*X8_HEIGHT];
int main(int argc, char **argv)
{
    char *end;
    if (argc != 2 || argv[1][0]<'0' || argv[1][0]>'9') return 2;
    errno = 0;
    unsigned long t = strtoul(argv[1],&end,10);
    if (errno || *end || t > UINT32_MAX) return 2;
    if (x8_render(pixels,X8_WIDTH,X8_HEIGHT,(uint32_t)t)) return 1;
    printf("P6\n%d %d\n255\n",X8_WIDTH,X8_HEIGHT);
    for (int i=0; i<X8_WIDTH*X8_HEIGHT; ++i) {
        uint16_t p = pixels[i];
        putchar((p>>11)*255/31);
        putchar(((p>>5)&63)*255/63);
        putchar((p&31)*255/31);
    }
    return fflush(stdout) == EOF || ferror(stdout);
}
