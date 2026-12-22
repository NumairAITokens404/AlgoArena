import test from 'node:test';
import assert from 'node:assert/strict';
import { execute as executeConfigured } from '../server/services/execution.js';
const execute = (problem, code, language) => executeConfigured(problem, code, language, { onlineCompilerKey: '', localExecution: true });
import { problems } from '../server/data/problems.js';
import { starterCodes } from '../server/services/languages.js';
const cases = [
  [1, 'def twoSum(nums,target):\n    seen={}\n    for i,n in enumerate(nums):\n        if target-n in seen: return [seen[target-n],i]\n        seen[n]=i', 'vector<int> twoSum(vector<int>& n,int t){unordered_map<int,int> s;for(int i=0;i<n.size();i++){if(s.count(t-n[i]))return {s[t-n[i]],i};s[n[i]]=i;}return {};}'],
  [6, 'def moveZeroes(nums):\n    nums[:]=[n for n in nums if n]+[0]*nums.count(0)', 'void moveZeroes(vector<int>& n){int w=0;for(int v:n)if(v)n[w++]=v;while(w<n.size())n[w++]=0;}'],
  [8, 'def isValid(s):\n    stack=[]\n    pairs={")":"(","]":"[","}":"{"}\n    for c in s:\n        if c in "([{": stack.append(c)\n        elif not stack or stack.pop()!=pairs[c]: return False\n    return not stack', 'bool isValid(string& s){stack<char> st;unordered_map<char,char> p={{\')\',\'(\'},{\']\',\'[\'},{\'}\',\'{\'}};for(char c:s){if(c==\'(\'||c==\'[\'||c==\'{\')st.push(c);else {if(st.empty()||st.top()!=p[c])return false;st.pop();}}return st.empty();}'],
  [9, 'def merge(intervals):\n    out=[]\n    for a,b in sorted(intervals):\n        if out and a<=out[-1][1]: out[-1][1]=max(out[-1][1],b)\n        else: out.append([a,b])\n    return out', 'vector<vector<int>> merge(vector<vector<int>>& a){sort(a.begin(),a.end());vector<vector<int>> out;for(auto p:a){if(!out.empty()&&p[0]<=out.back()[1])out.back()[1]=max(out.back()[1],p[1]);else out.push_back(p);}return out;}'],
  [10, 'def reverseList(head):\n    prev=None\n    while head:\n        nxt=head.next\n        head.next=prev\n        prev=head\n        head=nxt\n    return prev', 'ListNode* reverseList(ListNode* head){ListNode* p=nullptr;while(head){auto next=head->next;head->next=p;p=head;head=next;}return p;}'],
  [23, 'def evalRPN(tokens):\n    st=[]\n    for t in tokens:\n        if t in ["+","-","*","/"]:\n            b=st.pop(); a=st.pop()\n            st.append(a+b if t=="+" else a-b if t=="-" else a*b if t=="*" else int(a/b))\n        else: st.append(int(t))\n    return st[0]', 'int evalRPN(vector<string>& a){stack<int>s;for(auto t:a){if(t=="+"||t=="-"||t=="*"||t=="/"){int b=s.top();s.pop();int v=s.top();s.pop();s.push(t=="+"?v+b:t=="-"?v-b:t=="*"?v*b:v/b);}else s.push(stoi(t));}return s.top();}'],
  [24, 'def findMaxAverage(nums,k):\n    return max(sum(nums[i:i+k])/k for i in range(len(nums)-k+1))', 'double findMaxAverage(vector<int>& a,int k){double best=-1e20;for(int i=0;i+k<=a.size();i++){double s=0;for(int j=0;j<k;j++)s+=a[i+j];best=max(best,s/k);}return best;}'],
];
for (const [id, py, cpp] of cases) for(const [language, code] of [['Python', py], ['C++', cpp]]) {
  test(`${language}: ${problems[id-1].title}, including hidden cases`, { skip: process.platform !== 'darwin' }, async () => {
    const problem={...problems[id-1],id};
    const source = id === 10 && language === 'C++' ? starterCodes(problem)['C++'].split('ListNode* reverseList')[0] + code : code;
    const result=await execute(problem,source,language);
    assert.equal(result.status,'ACCEPTED',result.message);
    assert.equal(result.passedTestCases,problem.testCases.length);
  });
}
test('all 30 problems expose nonempty templates for each implemented language', () => {
  for(const problem of problems) for(const language of ['JavaScript','Python','C++']) assert.ok(starterCodes(problem)[language].includes(problem.functionName));
});
test('native runner reports wrong answers, compile errors, runtime errors, timeouts, and blocks user-file/network access', {skip:process.platform!=='darwin'}, async()=>{
  const p={...problems[0],id:1};
  for(const [code,status] of [
    ['def twoSum(nums,target):\n    return [0,1]','WRONG_ANSWER'],
    ['def twoSum(:','COMPILE_ERROR'],
    ['def twoSum(nums,target):\n    raise ValueError("example")','ERROR'],
    ['def twoSum(nums,target):\n    while True: pass','TIME_LIMIT'],
    ['def twoSum(nums,target):\n    return open("/Users/numair/Desktop/Algoarena/package.json").read()','ERROR'],
    ['import socket\ndef twoSum(nums,target):\n    return socket.create_connection(("127.0.0.1",8080))','ERROR'],
  ]) assert.equal((await execute(p,code,'Python')).status,status,code);
  assert.equal((await execute(p,'vector<int> twoSum( {','C++')).status,'COMPILE_ERROR');
});
