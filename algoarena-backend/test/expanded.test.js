import test from 'node:test';
import assert from 'node:assert/strict';
import { problems } from '../server/data/problems.js';
import { execute as executeConfigured } from '../server/services/execution.js';
const execute = (problem, code, language) => executeConfigured(problem, code, language, { onlineCompilerKey: '', localExecution: true });
const solutions = ["function containsDuplicate(nums){return new Set(nums).size!==nums.length}", "function isAnagram(s,t){return [...s].sort().join(\"\")===[...t].sort().join(\"\")}", "function maxProfit(prices){let min=Infinity,best=0;for(const x of prices){best=Math.max(best,x-min);min=Math.min(min,x)}return best}", "function productExceptSelf(nums){return nums.map((_,i)=>nums.reduce((a,x,j)=>j===i?a:a*x,1))}", "function missingNumber(nums){return nums.length*(nums.length+1)/2-nums.reduce((a,b)=>a+b,0)}", "function singleNumber(nums){return nums.reduce((a,b)=>a^b,0)}", "function lowerBound(nums,target){const i=nums.findIndex(x=>x>=target);return i<0?nums.length:i}", "function searchRange(nums,target){return [nums.indexOf(target),nums.lastIndexOf(target)]}", "function integerSqrt(x){return Math.floor(Math.sqrt(x))}", "function findMin(nums){return Math.min(...nums)}", "function dailyTemperatures(t){return t.map((x,i)=>{for(let j=i+1;j<t.length;j++)if(t[j]>x)return j-i;return 0})}", "function nextGreater(nums){return nums.map((x,i)=>nums.slice(i+1).find(v=>v>x)??-1)}", "function evalRPN(tokens){const s=[];for(const t of tokens){if([\"+\",\"-\",\"*\",\"/\"].includes(t)){const b=s.pop(),a=s.pop();s.push(t===\"+\"?a+b:t===\"-\"?a-b:t===\"*\"?a*b:Math.trunc(a/b))}else s.push(Number(t))}return s[0]}", "function findMaxAverage(nums,k){let best=-Infinity;for(let i=0;i+k<=nums.length;i++)best=Math.max(best,nums.slice(i,i+k).reduce((a,b)=>a+b,0)/k);return best}", "function minSubArrayLen(target,nums){let best=Infinity;for(let i=0;i<nums.length;i++){let sum=0;for(let j=i;j<nums.length;j++){sum+=nums[j];if(sum>=target){best=Math.min(best,j-i+1);break}}}return best===Infinity?0:best}", "function longestOnes(nums,k){let l=0,zeros=0,best=0;for(let r=0;r<nums.length;r++){if(!nums[r])zeros++;while(zeros>k)if(!nums[l++])zeros--;best=Math.max(best,r-l+1)}return best}", "function isSubsequence(s,t){let i=0;for(const c of t)if(c===s[i])i++;return i===s.length}", "function maxArea(height){let best=0;for(let i=0;i<height.length;i++)for(let j=i+1;j<height.length;j++)best=Math.max(best,(j-i)*Math.min(height[i],height[j]));return best}", "function climbStairs(n){let a=1,b=1;for(let i=1;i<=n;i++){const next=a+b;a=b;b=next}return a}", "function rob(nums){let a=0,b=0;for(const x of nums){const next=Math.max(b,a+x);a=b;b=next}return b}"];
for (let i = 0; i < solutions.length; i++) {
  test(`new bank: ${problems[i + 10].title}`, async () => {
    const problem = { ...problems[i + 10], id: i + 11 };
    const result = await execute(problem, solutions[i]);
    assert.equal(result.status, 'ACCEPTED', result.message);
    assert.equal(result.passedTestCases, problem.testCases.length);
    const wrong = await execute(problem, `function ${problem.functionName}(){return null}`);
    assert.notEqual(wrong.status, 'ACCEPTED');
  });
}
