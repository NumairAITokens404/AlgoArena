import { Problem } from '../models.js';
const test = (args, expected, hidden = false) => ({ args, expected, hidden });
const definitions = [
  [1, 'Two Sum', 'EASY', 'Hash Map', 'twoSum', 'nums, target',
    'Return the indices of two different numbers whose sum equals target. Exactly one pair exists. Return the indices in ascending order.\nExample: nums = [2,7,11,15], target = 9 → [0,1].',
    [test([[2,7,11,15],9],[0,1]), test([[3,2,4],6],[1,2]), test([[3,3],6],[0,1],true), test([[-3,4,3,90],0],[0,2],true)],
    'Consider storing each visited number and its index in a Map.'],
  [2, 'First Unique Character', 'EASY', 'Hash Map', 'firstUniqChar', 's',
    'Return the index of the first character that appears exactly once in a lowercase English string. Return -1 if none exists.\nExample: s = "leetcode" → 0.',
    [test(['leetcode'],0), test(['loveleetcode'],2), test(['aabb'],-1,true), test(['z'],0,true), test([''],-1,true)],
    'Count character frequencies, then scan the string in its original order.'],
  [3, 'Binary Search', 'EASY', 'Binary Search', 'binarySearch', 'nums, target',
    'Given an ascending sorted array of distinct integers, return the target index or -1 if absent. Aim for O(log n) time.\nExample: nums = [1,3,5,7,9], target = 5 → 2.',
    [test([[1,3,5,7,9],5],2), test([[1,3,5,7,9],2],-1), test([[2,4,6,8,10],10],4,true), test([[1],1],0,true), test([[],2],-1,true)],
    'Maintain an inclusive search interval and discard half after each comparison.'],
  [4, 'Search in Rotated Sorted Array', 'MEDIUM', 'Binary Search', 'search', 'nums, target',
    'An ascending array of distinct integers has been rotated. Return the target index or -1 if absent. Aim for O(log n) time.\nExample: nums = [4,5,6,7,0,1,2], target = 0 → 4.',
    [test([[4,5,6,7,0,1,2],0],4), test([[4,5,6,7,0,1,2],3],-1), test([[6,7,1,2,3,4,5],6],0,true), test([[1],0],-1,true)],
    'At each midpoint, determine which half is sorted before choosing the next interval.'],
  [5, 'Maximum Subarray', 'MEDIUM', 'Arrays', 'maxSubArray', 'nums',
    'Return the largest sum of a non-empty contiguous subarray. The input contains at least one integer.\nExample: nums = [-2,1,-3,4,-1,2,1,-5,4] → 6, from [4,-1,2,1].',
    [test([[-2,1,-3,4,-1,2,1,-5,4]],6), test([[1]],1), test([[5,4,-1,7,8]],23,true), test([[-5,-2,-8,-1]],-1,true)],
    'Compare extending the current subarray with starting a new subarray at each position.'],
  [6, 'Move Zeroes', 'EASY', 'Arrays', 'moveZeroes', 'nums',
    'Move every zero to the end of nums in place, preserving the order of non-zero values. Return nothing; the updated array is checked.\nExample: [0,1,0,3,12] → [1,3,12,0,0].',
    [test([[0,1,0,3,12]],[1,3,12,0,0]), test([[0]],[0]), test([[1,2,3]],[1,2,3],true), test([[0,0,1]],[1,0,0],true), test([[]],[],true)],
    'Use a write pointer for non-zero values, then fill the remaining positions with zero.'],
  [7, 'Longest Substring Without Repeating Characters', 'MEDIUM', 'Sliding Window', 'lengthOfLongestSubstring', 's',
    'Return the length of the longest contiguous substring with no repeated characters. Inputs use ASCII characters.\nExample: s = "abcabcbb" → 3.',
    [test(['abcabcbb'],3), test(['bbbbb'],1), test(['pwwkew'],3,true), test([''],0,true), test(['abba'],2,true)],
    'Maintain a window with unique characters and move its left boundary when a duplicate appears.'],
  [8, 'Valid Parentheses', 'EASY', 'Stack', 'isValid', 's',
    'The string contains only ()[]{}. Return true when every opening bracket has a matching closing bracket in the correct order. An empty string is valid.\nExample: "()[]{}" → true; "([)]" → false.',
    [test(['()'],true), test(['()[]{}'],true), test(['(]'],false,true), test(['([)]'],false,true), test([''],true,true), test(['('],false,true)],
    'A stack tracks the most recent opening bracket that still needs a match.'],
  [9, 'Merge Intervals', 'MEDIUM', 'Arrays', 'merge', 'intervals',
    'Merge all overlapping closed intervals. Return intervals sorted by their starting value. Touching endpoints overlap.\nExample: [[1,3],[2,6],[8,10],[15,18]] → [[1,6],[8,10],[15,18]].',
    [test([[[1,3],[2,6],[8,10],[15,18]]],[[1,6],[8,10],[15,18]]), test([[[1,4],[4,5]]],[[1,5]]), test([[[3,4],[1,2],[2,3]]],[[1,4]],true), test([[]],[],true)],
    'Sort by starting value and merge each interval with the last interval in your result when they overlap.'],
  [10, 'Reverse Linked List', 'EASY', 'Linked List', 'reverseList', 'head',
    'Reverse a singly linked list and return its new head. Each node has { val, next }. The runner converts test arrays into linked nodes.\nExample: 1 → 2 → 3 → null becomes 3 → 2 → 1 → null. An empty list is represented by null.',
    [test([[1,2,3,4,5]],[5,4,3,2,1]), test([[1,2]],[2,1]), test([[1]],[1],true), test([[]],[],true)],
    'Save the next node before reversing its link, and carry previous and current pointers.'],
];
export const problems = definitions.map(([id,title,difficulty,concept,functionName,params,description,testCases,hint]) => ({
  _id: id, title, difficulty, concept, functionName, description, testCases,
  starterCode: `function ${functionName}(${params}) {\n    // Write your solution here\n}\n`,
  learning: { hint },
}));
export async function seedProblems() {
  await Problem.bulkWrite(problems.map(problem => ({ updateOne: { filter: { _id: problem._id }, update: { $setOnInsert: problem }, upsert: true } })));
}
export function publicProblem(problem) {
  const value = problem.toJSON ? problem.toJSON() : { ...problem, id: problem._id };
  const { testCases, learning, _id, ...safe } = value;
  return { ...safe, examples: testCases.filter(t => !t.hidden) };
}
