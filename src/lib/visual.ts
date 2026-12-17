export const algorithms = [
  {
    name: "Binary search",
    param: "Target",
    value: 7,
    cost: "O(log n) search · O(1) extra space",
    hint: "Keep the target inside the inclusive search interval.",
  },
  {
    name: "Insertion sort",
    param: "",
    value: 0,
    cost: "O(n²) worst case · O(1) extra space",
    hint: "The prefix is sorted after each insertion.",
  },
  {
    name: "Two pointers",
    param: "Pair sum",
    value: 10,
    cost: "O(n) scan · O(1) extra space",
    hint: "A sum that is too small rules out the left value. A large sum rules out the right value.",
  },
  {
    name: "Sliding window",
    param: "Window length",
    value: 3,
    cost: "O(n) time · O(1) extra space",
    hint: "Add the incoming value and remove the outgoing value.",
  },
  {
    name: "Next greater value",
    param: "",
    value: 0,
    cost: "O(n) time · O(n) extra space",
    hint: "Keep a stack of unresolved indices. Each index is pushed and popped at most once.",
  },
  {
    name: "Nonadjacent sum",
    param: "",
    value: 0,
    cost: "O(n) time · O(n) table",
    hint: "Choose the better of skipping today or taking it and skipping yesterday.",
  },
];
export type Frame = { a: number[]; hot: number[]; range: number[]; text: string; state: string };
export function trace(kind: number, arr: number[], target: number) {
  if (!arr.length || arr.length > 16 || arr.some((n) => !Number.isInteger(n) || n < 1 || n > 99))
    throw Error("Use 1 to 16 whole numbers from 1 to 99.");
  if (!Number.isInteger(target) || Math.abs(target) > 999)
    throw Error("Enter an integer from −999 to 999.");
  const a = arr.slice(),
    n = a.length,
    frames: Frame[] = [];
  function snap(text: string, hot: number[] = [], state = "", range: number[] = []) {
    frames.push({ a: [...a], text, hot, state, range });
  }
  if (kind === 0 || kind === 2) {
    a.sort((x, y) => x - y);
    snap("Start with sorted input. The displayed costs exclude this setup sort.");
  }
  if (kind === 0) {
    let l = 0,
      r = n - 1;
    while (l <= r) {
      const m = Math.floor((l + r) / 2),
        state = "low = " + l + "    mid = " + m + "    high = " + r;
      if (a[m] === target) {
        snap("Found " + target + " at index " + m + ".", [m], state, [l, r]);
        return frames;
      }
      snap(
        a[m] < target
          ? a[m] + " is too small. Move low to " + (m + 1) + "."
          : a[m] + " is too large. Move high to " + (m - 1) + ".",
        [m],
        state,
        [l, r],
      );
      if (a[m] < target) l = m + 1;
      else r = m - 1;
    }
    snap("Empty interval. Target absent.");
  } else if (kind === 1) {
    snap("Start with a sorted prefix of length one.", [0]);
    for (let i = 1; i < n; i++) {
      let j = i;
      snap("Insert " + a[j] + " into the sorted prefix.", [j], "i = " + i, [0, i - 1]);
      while (j > 0 && a[j - 1] > a[j]) {
        snap("Swap " + a[j - 1] + " and " + a[j] + ".", [j - 1, j], "j = " + j);
        [a[j], a[j - 1]] = [a[j - 1], a[j]];
        j--;
      }
      snap("Value placed at index " + j + ".", [j], "prefix length = " + (i + 1), [0, i]);
    }
    snap("Sorted in ascending order.", [], "", [0, n - 1]);
  } else if (kind === 2) {
    let l = 0,
      r = n - 1;
    while (l < r) {
      const sum = a[l] + a[r],
        state = a[l] + " + " + a[r] + " = " + sum;
      if (sum === target) {
        snap("Pair found at indices " + l + " and " + r + ".", [l, r], state);
        return frames;
      }
      snap(
        sum < target
          ? "Too small. Advance the left pointer."
          : "Too large. Retreat the right pointer.",
        [l, r],
        state,
        [l, r],
      );
      if (sum < target) l++;
      else r--;
    }
    snap("No distinct pair reaches " + target + ".");
  } else if (kind === 3) {
    if (target < 1 || target > n) throw Error("Window length must be between 1 and " + n + ".");
    let sum = 0,
      best = 0,
      at = 0;
    for (let i = 0; i < n; i++) {
      sum += a[i] - (i >= target ? a[i - target] : 0);
      if (i + 1 >= target && sum > best) {
        best = sum;
        at = i - target + 1;
      }
      snap(
        "Add " + a[i] + (i >= target ? ", remove " + a[i - target] : "") + ".",
        [i],
        "sum = " + sum + "    best = " + (best || "—"),
        [Math.max(0, i - target + 1), i],
      );
    }
    snap("Maximum window sum is " + best + ".", [], "start = " + at, [at, at + target - 1]);
  } else if (kind === 4) {
    const stack: number[] = [],
      out = Array(n).fill("—"),
      status = () => "stack indices [" + stack.join(", ") + "]\nanswers [" + out.join(", ") + "]";
    a.forEach((v, i) => {
      while (stack.length && a[stack.at(-1)!] < v) {
        const j = stack.pop()!;
        out[j] = v;
        snap(
          v + " is the first greater value after " + a[j] + ". Pop index " + j + ".",
          [j, i],
          status(),
        );
      }
      stack.push(i);
      snap("Push index " + i + ".", [i], status());
    });
    snap("Remaining indices have no greater value to the right.", [], status());
  } else {
    const dp = [0];
    for (let i = 0; i < n; i++) {
      const take = (dp[i - 1] || 0) + a[i],
        skip = dp[i];
      dp.push(Math.max(take, skip));
      snap(
        "Take " +
          a[i] +
          " for " +
          take +
          " or skip for " +
          skip +
          ". " +
          (take > skip ? "Take." : "Skip."),
        [i],
        "dp = [" + dp.join(", ") + "]",
        [0, i],
      );
    }
    snap("Best nonadjacent sum is " + dp[n] + ".", [], "dp = [" + dp.join(", ") + "]");
  }
  return frames;
}
