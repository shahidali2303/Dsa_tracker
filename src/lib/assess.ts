export const starter = `#include <iostream>
#include <vector>
#include <algorithm>
#include <string>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Read from cin and write to cout.

    return 0;
}
`;
export type Question = { title: string; prompt: string; cases: [string, string][] };
export const sets: { name: string; minutes: number; questions: Question[] }[] = [
  {
    name: "Warm-up · Arrays",
    minutes: 15,
    questions: [
      {
        title: "First peak day",
        prompt:
          "Read n (1–100,000) followed by n daily balances between −10⁹ and 10⁹. Print the 1-based index of the earliest day with the maximum balance.",
        cases: [
          ["5\n-4 -2 -2 -6 -3", "2"],
          ["1\n0", "1"],
          ["4\n1 2 3 8", "4"],
          ["3\n7 7 7", "1"],
        ],
      },
    ],
  },
  {
    name: "Screening · Strings & windows",
    minutes: 45,
    questions: [
      {
        title: "Single occurrence",
        prompt:
          "Read a nonempty lowercase English string of length at most 100,000. Print the first character appearing exactly once or -1 if none exists.",
        cases: [
          ["zzapple", "a"],
          ["abba", "-1"],
          ["x", "x"],
          ["aabbcde", "c"],
        ],
      },
      {
        title: "Cheapest block",
        prompt:
          "Read n and k (1 ≤ k ≤ n ≤ 100,000), then n signed costs with absolute value at most 10⁹. Print the smallest sum of k consecutive costs.",
        cases: [
          ["5 3\n3 -1 2 1 7", "2"],
          ["3 1\n-4 -8 4", "-8"],
          ["3 3\n1000000000 1000000000 1000000000", "3000000000"],
          ["5 2\n8 7 5 3 2", "5"],
        ],
      },
    ],
  },
  {
    name: "Interview · Search & DP",
    minutes: 80,
    questions: [
      {
        title: "Delivery limit",
        prompt:
          "Read n and d (1 ≤ d ≤ n ≤ 100,000) and n positive weights up to 10⁹. Ship packages in the given order over at most d days. Each package must fit wholly into one day. Print the minimum daily capacity.",
        cases: [
          ["5 3\n1 2 3 4 5", "6"],
          ["3 3\n8 1 2", "8"],
          ["4 1\n7 2 9 1", "19"],
          ["6 3\n3 2 2 4 1 4", "6"],
        ],
      },
      {
        title: "Festival shifts",
        prompt:
          "Read n (1–100,000) and n rewards between −10⁹ and 10⁹. Select any number of nonadjacent days. Print the maximum possible reward. Taking no shifts is allowed.",
        cases: [
          ["5\n2 7 9 3 1", "12"],
          ["3\n-3 -1 -9", "0"],
          ["1\n8", "8"],
          ["5\n1000000000 1 1000000000 1 1000000000", "3000000000"],
        ],
      },
      {
        title: "One pass",
        prompt:
          "Read n and k (1 ≤ n ≤ 100,000 and 0 ≤ k ≤ n), then n integers that are 0 or 1. Print the length of the longest contiguous segment containing at most k zeros.",
        cases: [
          ["6 1\n1 1 0 1 0 0", "4"],
          ["4 0\n0 0 0 0", "0"],
          ["3 3\n0 1 0", "3"],
          ["7 1\n0 1 0 1 1 1 1", "6"],
        ],
      },
    ],
  },
];
export const matches = (a: string, b: string) =>
  a.trim().replace(/\s+/g, " ") === b.trim().replace(/\s+/g, " ");
