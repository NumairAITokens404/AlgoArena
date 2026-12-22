import assert from 'node:assert/strict';
import { execute } from '../algoarena-backend/server/services/execution.js';
import { config } from '../algoarena-backend/server/config.js';
import { problems } from '../algoarena-backend/server/data/problems.js';
import { starterCodes } from '../algoarena-backend/server/services/languages.js';
if (!config.onlineCompilerKey) throw new Error('Set ONLINE_COMPILER_API_KEY in algoarena-backend/.env first.');
const cases = [
 [1,'JavaScript','function twoSum(a,t){const m=new Map();for(let i=0;i<a.length;i++){if(m.has(t-a[i]))return [m.get(t-a[i]),i];m.set(a[i],i);}}'],
 [1,'Python','def twoSum(a,t):\n    m={}\n    for i,n in enumerate(a):\n        if t-n in m: return [m[t-n],i]\n        m[n]=i'],
 [1,'C++','vector<int> twoSum(vector<int>& a,int t){unordered_map<int,int> m;for(int i=0;i<a.size();i++){if(m.count(t-a[i]))return {m[t-a[i]],i};m[a[i]]=i;}return {};}'],
 [6,'JavaScript','function moveZeroes(a){let w=0;for(const n of a)if(n)a[w++]=n;while(w<a.length)a[w++]=0;}'],
 [6,'Python','def moveZeroes(a):\n    a[:]=[n for n in a if n]+[0]*a.count(0)'],
 [6,'C++','void moveZeroes(vector<int>& a){int w=0;for(int n:a)if(n)a[w++]=n;while(w<a.size())a[w++]=0;}'],
 [10,'JavaScript','function reverseList(head){let p=null;while(head){const n=head.next;head.next=p;p=head;head=n;}return p;}'],
 [10,'Python','def reverseList(head):\n    p=None\n    while head:\n        n=head.next; head.next=p; p=head; head=n\n    return p'],
 [10,'C++','ListNode* reverseList(ListNode* head){ListNode* p=nullptr;while(head){auto n=head->next;head->next=p;p=head;head=n;}return p;}'],
];
for (const [id,language,code] of cases) {
 const problem={...problems[id-1],id};
 const source=id===10&&language==='C++'?starterCodes(problem)['C++'].split('ListNode* reverseList')[0]+code:code;
 const result=await execute(problem,source,language);
 assert.equal(result.status,'ACCEPTED',`${language} problem ${id}: ${result.status} ${result.message}`);
 console.log(`${language}: ${problem.title} passed ${result.passedTestCases}/${result.totalTestCases}`);
}
for (const [code,status] of [
 ['function twoSum(){return []}','WRONG_ANSWER'],
 ['function twoSum( {','COMPILE_ERROR'],
 ['function twoSum(){throw new Error("example")}','ERROR'],
 ['function twoSum(){while(true){}}','TIME_LIMIT'],
]) {
 const result=await execute({...problems[0],id:1},code,'JavaScript');
 assert.equal(result.status,status);
 console.log(`JavaScript: ${status} verified`);
}
for (const [language,code,status] of [
 ['Python','def twoSum(:','COMPILE_ERROR'],
 ['Python','def twoSum(a,t):\n    raise ValueError("example")','ERROR'],
 ['Python','def twoSum(a,t):\n    while True: pass','TIME_LIMIT'],
 ['C++','vector<int> twoSum( {','COMPILE_ERROR'],
 ['C++','vector<int> twoSum(vector<int>& a,int t){throw runtime_error("example");}','ERROR'],
 ['C++','vector<int> twoSum(vector<int>& a,int t){while(true){}}','TIME_LIMIT'],
]) {
 const result=await execute({...problems[0],id:1},code,language);
 assert.equal(result.status,status,`${language}: ${result.message}`);
 console.log(`${language}: ${status} verified`);
}
console.log('Live compiler verification passed. No database records were changed.');
