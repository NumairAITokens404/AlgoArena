export const languages = ['JavaScript', 'Python', 'C++'];
export function signature(problem) {
  const params = problem.starterCode.match(/function \w+\(([^)]*)\)/)?.[1].split(',').map(s => s.trim()) || [];
  const sample = problem.testCases.find(t => t.args)?.args || [];
  const id = problem.id ?? problem._id;
  const type = value => typeof value === 'string' ? 'string' : Array.isArray(value) ? (Array.isArray(value[0]) ? 'matrix' : typeof value[0] === 'string' ? 'strings' : 'array') : typeof value === 'boolean' ? 'bool' : 'int';
  return { id, params, types: sample.map((v, i) => id === 10 && i === 0 ? 'list' : type(v)), result: id === 6 ? 'void' : id === 10 ? 'list' : id === 24 ? 'double' : type(problem.testCases[0].expected) };
}
export const cppType = { int: 'int', double: 'double', bool: 'bool', string: 'string', array: 'vector<int>', strings: 'vector<string>', matrix: 'vector<vector<int>>', list: 'ListNode*', void: 'void' };
export function starterCodes(problem) {
  const { params, types, result, id } = signature(problem);
  const list = id === 10 ? 'struct ListNode { int val; ListNode* next; ListNode(int v, ListNode* n = nullptr): val(v), next(n) {} };\n\n' : '';
  return {
    JavaScript: problem.starterCode,
    Python: `${id === 10 ? 'class ListNode:\n    def __init__(self, val=0, next=None):\n        self.val = val\n        self.next = next\n\n' : ''}def ${problem.functionName}(${params.join(', ')}):\n    # Write your solution here\n    pass\n`,
    'C++': `// Standard library headers and using namespace std are provided.\n${list}${cppType[result]} ${problem.functionName}(${params.map((p, i) => `${cppType[types[i]]}${['array','strings','matrix','string'].includes(types[i]) ? '&' : ''} ${p}`).join(', ')}) {\n    // Write your solution here\n}\n`,
  };
}
