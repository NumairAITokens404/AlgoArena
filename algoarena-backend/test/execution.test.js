import test from 'node:test';
import assert from 'node:assert/strict';
import { execute as executeConfigured } from '../server/services/execution.js';
const execute = (problem, code, language) => executeConfigured(problem, code, language, { onlineCompilerKey: '', localExecution: true });
import { problems } from '../server/data/problems.js';
export const solutions = [
  'function twoSum(nums,target){const seen=new Map();for(let i=0;i<nums.length;i++){if(seen.has(target-nums[i]))return [seen.get(target-nums[i]),i];seen.set(nums[i],i);}}',
  'function firstUniqChar(s){return [...s].findIndex(c=>s.indexOf(c)===s.lastIndexOf(c));}',
  'function binarySearch(nums,target){let l=0,r=nums.length-1;while(l<=r){let m=Math.floor((l+r)/2);if(nums[m]===target)return m;if(nums[m]<target)l=m+1;else r=m-1;}return -1;}',
  'function search(nums,target){return nums.indexOf(target);}',
  'function maxSubArray(nums){let best=nums[0],current=nums[0];for(let i=1;i<nums.length;i++){current=Math.max(nums[i],current+nums[i]);best=Math.max(best,current);}return best;}',
  'function moveZeroes(nums){let w=0;for(const n of nums)if(n!==0)nums[w++]=n;while(w<nums.length)nums[w++]=0;}',
  'function lengthOfLongestSubstring(s){let l=0,best=0;const seen=new Set();for(let r=0;r<s.length;r++){while(seen.has(s[r]))seen.delete(s[l++]);seen.add(s[r]);best=Math.max(best,r-l+1);}return best;}',
  'function isValid(s){const stack=[],pairs={")":"(","]":"[","}":"{"};for(const c of s){if("([{ ".trim().includes(c))stack.push(c);else if(stack.pop()!==pairs[c])return false;}return stack.length===0;}',
  'function merge(intervals){intervals.sort((a,b)=>a[0]-b[0]);const out=[];for(const pair of intervals){const last=out[out.length-1];if(last&&pair[0]<=last[1])last[1]=Math.max(last[1],pair[1]);else out.push([...pair]);}return out;}',
  'function reverseList(head){let prev=null;while(head){const next=head.next;head.next=prev;prev=head;head=next;}return prev;}',
];
for (let i = 0; i < solutions.length; i++) {
  test(`executes ${problems[i].title} against its public and hidden cases`, async () => {
    const result = await execute({ ...problems[i], id: problems[i]._id }, solutions[i]);
    assert.equal(result.status, 'ACCEPTED', result.message);
    assert.equal(result.passedTestCases, problems[i].testCases.length);
    assert.ok(result.executionTime >= 0);
  });
}
test('distinguishes wrong answers, syntax errors, runtime errors, and infinite loops', async () => {
  const problem = { ...problems[0], id: 1 };
  assert.equal((await execute(problem, 'function twoSum(){return [0,1]}')).status, 'WRONG_ANSWER');
  assert.equal((await execute(problem, 'function twoSum( {')).status, 'COMPILE_ERROR');
  assert.equal((await execute(problem, 'function twoSum(){throw new Error("oops")}')).status, 'ERROR');
  assert.equal((await execute(problem, 'function twoSum(){while(true){}}')).status, 'TIME_LIMIT');
});
test('does not expose process, require, or host environment to submitted code', async () => {
  const result = await execute({ ...problems[0], id: 1 }, 'function twoSum(){return process.env}');
  assert.equal(result.status, 'ERROR');
  assert.match(result.message, /process is not defined/);
});
test('rejects cyclic returned linked lists', async () => {
  const result = await execute({ ...problems[9], id: 10 }, 'function reverseList(head){head.next=head;return head;}');
  assert.equal(result.status, 'ERROR');
  assert.match(result.message, /cycle/);
});
