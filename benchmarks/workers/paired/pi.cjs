'use strict';

const { compile } = require('../../../backend/src/services/epistemic/codeExpressionCompiler');
const zero = () => [0n, 1n];
const add = (a, b) => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];
const multiply = (a, b) => [a[0] * b[0], a[1] * b[1]];
const negative = a => [-a[0], a[1]];

function divide(a, b) {
  if (b[0] === 0n) throw Error('Division by zero');
  return multiply(a, [b[1], b[0]]);
}

function product(a, b) {
  if (a[1][0] !== 0n && b[1][0] !== 0n) throw Error('Nonlinear pi expression');
  return [multiply(a[0], b[0]), add(multiply(a[0], b[1]), multiply(a[1], b[0]))];
}

function quotient(a, b) {
  if (b[1][0] !== 0n) throw Error('Nonconstant denominator');
  return a.map(term => divide(term, b[0]));
}

function binary(node) {
  const left = evaluate(node.left);
  const right = evaluate(node.right);
  const operations = {
    '+': () => left.map((term, index) => add(term, right[index])),
    '-': () => left.map((term, index) => add(term, negative(right[index]))),
    '*': () => product(left, right),
    '/': () => quotient(left, right)
  };
  if (!operations[node.operator]) throw Error('Unsupported exact operator');
  return operations[node.operator]();
}

function evaluate(node) {
  if (node.type === 'number' && Number.isSafeInteger(node.value)) return [[BigInt(node.value), 1n], zero()];
  if (node.type === 'input' && node.name === 'a') return [zero(), [1n, 1n]];
  if (node.type === 'binary') return binary(node);
  if (node.type === 'unary') return evaluate(node.value).map(term => node.operator === '-' ? negative(term) : term);
  throw Error('Outside the exact linear pi language');
}

function coefficient(text) {
  if (typeof text !== 'string' || text.length > 100) return NaN;
  try {
    const tree = compile(text.replaceAll('π', 'pi').replaceAll('pi', 'a'));
    const [constant, value] = evaluate(tree);
    if (constant[0] !== 0n) return NaN;
    return Number(value[0]) / Number(value[1]);
  } catch { return NaN; }
}

module.exports = { coefficient };
