package com.tahaddi.mufradat;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Pure-Java QR Code SVG generator (Versions 1-6, ECC Level L, Byte Mode).
 */
public class QrSvgGenerator {
    private static final int[] GF_EXP = new int[512];
    private static final int[] GF_LOG = new int[256];

    static {
        int x = 1;
        for (int i = 0; i < 255; i++) {
            GF_EXP[i] = x;
            GF_LOG[x] = i;
            x <<= 1;
            if ((x & 0x100) != 0) x ^= 0x11d;
        }
        for (int i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
    }

    private static final int[] SIZES = { 0, 21, 25, 29, 33, 37, 41 };
    private static final int[] DATA_CW = { 0, 19, 34, 55, 80, 108, 136 };
    private static final int[] EC_PER_BLOCK = { 0, 7, 10, 15, 20, 26, 18 };
    private static final int[] BLOCKS = { 0, 1, 1, 1, 1, 1, 2 };
    private static final int[][] ALIGNS = {
        {}, {}, { 6, 18 }, { 6, 22 }, { 6, 26 }, { 6, 30 }, { 6, 34 }
    };
    private static final int FORMAT_L_MASK0 = 0x77c4;

    private static int gfMul(int a, int b) {
        return (a == 0 || b == 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
    }

    private static int[] rsGeneratorPoly(int ecLen) {
        int[] poly = { 1 };
        for (int i = 0; i < ecLen; i++) {
            int[] next = new int[poly.length + 1];
            int factor = GF_EXP[i];
            for (int j = 0; j < poly.length; j++) {
                next[j] ^= poly[j];
                next[j + 1] ^= gfMul(poly[j], factor);
            }
            poly = next;
        }
        return poly;
    }

    private static int[] rsEncode(int[] data, int ecLen) {
        int[] gen = rsGeneratorPoly(ecLen);
        int[] res = new int[data.length + ecLen];
        System.arraycopy(data, 0, res, 0, data.length);
        for (int i = 0; i < data.length; i++) {
            int coef = res[i];
            if (coef != 0) {
                for (int j = 0; j < gen.length; j++) {
                    res[i + j] ^= gfMul(gen[j], coef);
                }
            }
        }
        int[] ec = new int[ecLen];
        System.arraycopy(res, data.length, ec, 0, ecLen);
        return ec;
    }

    public static String generateSVG(String text, int pixelSize) {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        int version = 1;
        while (version <= 6 && bytes.length > DATA_CW[version] - 2) version++;
        if (version > 6) version = 6;

        int dataCwCount = DATA_CW[version];
        int ecLen = EC_PER_BLOCK[version];
        int blocks = BLOCKS[version];
        int size = SIZES[version];

        List<Integer> bits = new ArrayList<>();
        pushBits(bits, 0b0100, 4);
        pushBits(bits, Math.min(bytes.length, dataCwCount - 2), 8);
        for (int i = 0; i < Math.min(bytes.length, dataCwCount - 2); i++) {
            pushBits(bits, bytes[i] & 0xff, 8);
        }

        int maxBits = dataCwCount * 8;
        for (int i = 0; i < 4 && bits.size() < maxBits; i++) bits.add(0);
        while (bits.size() % 8 != 0) bits.add(0);

        int[] codewords = new int[dataCwCount];
        int cwIdx = 0;
        for (int i = 0; i < bits.size() && cwIdx < dataCwCount; i += 8) {
            int val = 0;
            for (int j = 0; j < 8; j++) val = (val << 1) | bits.get(i + j);
            codewords[cwIdx++] = val;
        }
        int[] pads = { 0xec, 0x11 };
        int p = 0;
        while (cwIdx < dataCwCount) codewords[cwIdx++] = pads[(p++) & 1];

        int blockLen = dataCwCount / blocks;
        int[][] dataBlocks = new int[blocks][blockLen];
        int[][] ecBlocks = new int[blocks][ecLen];
        for (int b = 0; b < blocks; b++) {
            System.arraycopy(codewords, b * blockLen, dataBlocks[b], 0, blockLen);
            ecBlocks[b] = rsEncode(dataBlocks[b], ecLen);
        }

        int[] finalCw = new int[dataCwCount + blocks * ecLen];
        int fIdx = 0;
        for (int i = 0; i < blockLen; i++) {
            for (int b = 0; b < blocks; b++) finalCw[fIdx++] = dataBlocks[b][i];
        }
        for (int i = 0; i < ecLen; i++) {
            for (int b = 0; b < blocks; b++) finalCw[fIdx++] = ecBlocks[b][i];
        }

        int[][] grid = new int[size][size];
        boolean[][] reserved = new boolean[size][size];

        placeFinder(grid, reserved, size, 0, 0);
        placeFinder(grid, reserved, size, 0, size - 7);
        placeFinder(grid, reserved, size, size - 7, 0);

        for (int i = 8; i < size - 8; i++) {
            setMod(grid, reserved, size, 6, i, i % 2 == 0);
            setMod(grid, reserved, size, i, 6, i % 2 == 0);
        }

        int[] align = ALIGNS[version];
        for (int r : align) {
            for (int c : align) {
                if (reserved[r][c]) continue;
                for (int dr = -2; dr <= 2; dr++) {
                    for (int dc = -2; dc <= 2; dc++) {
                        boolean dark = Math.max(Math.abs(dr), Math.abs(dc)) != 1;
                        setMod(grid, reserved, size, r + dr, c + dc, dark);
                    }
                }
            }
        }

        setMod(grid, reserved, size, size - 8, 8, true);
        for (int i = 0; i < 9; i++) {
            if (i != 6) { reserved[8][i] = true; reserved[i][8] = true; }
        }
        for (int i = 0; i < 8; i++) {
            reserved[8][size - 1 - i] = true;
            reserved[size - 1 - i][8] = true;
        }

        int bitIdx = 0;
        int totalBits = finalCw.length * 8;
        boolean up = true;
        for (int col = size - 1; col >= 1; col -= 2) {
            if (col == 6) col--;
            for (int step = 0; step < size; step++) {
                int r = up ? size - 1 - step : step;
                for (int dc = 0; dc < 2; dc++) {
                    int c = col - dc;
                    if (reserved[r][c]) continue;
                    int bit = 0;
                    if (bitIdx < totalBits) {
                        bit = (finalCw[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
                        bitIdx++;
                    }
                    grid[r][c] = ((r + c) % 2 == 0) ? (bit ^ 1) : bit;
                }
            }
            up = !up;
        }

        int[][] coords1 = {
            {8,0},{8,1},{8,2},{8,3},{8,4},{8,5},{8,7},{8,8},
            {7,8},{5,8},{4,8},{3,8},{2,8},{1,8},{0,8}
        };
        int[][] coords2 = {
            {size-1,8},{size-2,8},{size-3,8},{size-4,8},{size-5,8},{size-6,8},{size-7,8},
            {8,size-8},{8,size-7},{8,size-6},{8,size-5},{8,size-4},{8,size-3},{8,size-2},{8,size-1}
        };
        for (int i = 0; i < 15; i++) {
            int bit = (FORMAT_L_MASK0 >> (14 - i)) & 1;
            grid[coords1[i][0]][coords1[i][1]] = bit;
            grid[coords2[i][0]][coords2[i][1]] = bit;
        }

        int quiet = 3;
        int total = size + quiet * 2;
        StringBuilder path = new StringBuilder();
        for (int r = 0; r < size; r++) {
            for (int c = 0; c < size; c++) {
                if (grid[r][c] == 1) {
                    path.append('M').append(c + quiet).append(',').append(r + quiet).append("h1v1h-1z");
                }
            }
        }
        return "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 " + total + " " + total
            + "\" width=\"" + pixelSize + "\" height=\"" + pixelSize
            + "\" shape-rendering=\"crispEdges\"><rect width=\"" + total + "\" height=\"" + total
            + "\" fill=\"#fcfbf7\" rx=\"2\"/><path d=\"" + path + "\" fill=\"#142320\"/></svg>";
    }

    private static void pushBits(List<Integer> bits, int val, int len) {
        for (int i = len - 1; i >= 0; i--) bits.add((val >> i) & 1);
    }

    private static void setMod(int[][] grid, boolean[][] reserved, int size, int r, int c, boolean dark) {
        if (r < 0 || c < 0 || r >= size || c >= size) return;
        grid[r][c] = dark ? 1 : 0;
        reserved[r][c] = true;
    }

    private static void placeFinder(int[][] grid, boolean[][] reserved, int size, int row, int col) {
        for (int r = -1; r <= 7; r++) {
            for (int c = -1; c <= 7; c++) {
                int rr = row + r, cc = col + c;
                if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
                boolean outer = r >= 0 && r <= 6 && c >= 0 && c <= 6;
                boolean border = r == 0 || r == 6 || c == 0 || c == 6;
                boolean center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
                setMod(grid, reserved, size, rr, cc, outer && (border || center));
            }
        }
    }
}
