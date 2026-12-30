// #define, #if and comments: GLSL source to a list of tokens.
import { closingPlace, isName, splitAtCommas, tokenize } from './tokens.js';

const evaluate = (0, eval);
const PREDEFINED = { GL_ES: '1', __VERSION__: '300', GL_FRAGMENT_PRECISION_HIGH: '1' };

const fillIn = (macro, args) =>
  macro.body.flatMap((token) => {
    const i = macro.args.indexOf(token);
    return i >= 0 ? args[i] || [] : [token];
  });

// inside: macros being expanded, which must not expand again
function expand(tokens, macros, inside = new Set()) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i], macro = isName(token) && !inside.has(token) ? macros.get(token) : undefined;
    if (!macro || (macro.args && tokens[i + 1] !== '(')) {
      out.push(token);
      continue;
    }
    let { body } = macro;
    if (macro.args) {
      const end = closingPlace(tokens, i + 1, '(', ')');
      const args = splitAtCommas(tokens.slice(i + 2, end)).map((arg) => expand(arg, macros, inside));
      body = fillIn(macro, args);
      i = end;
    }
    for (const t of expand(body, macros, new Set(inside).add(token))) out.push(t);
  }
  return out;
}

function isTrue(condition, macros) {
  const known = condition.replace(/defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)/g, (_, a, b) =>
    (macros.has(a || b) ? ' 1 ' : ' 0 '));
  const numbers = expand(tokenize(known), macros).map((t) => (isName(t) ? '0' : t.replace(/[uU]$/, '')));
  try {
    return !!evaluate(`(${numbers.join(' ') || '0'})`);
  } catch (e) {
    throw new Error(`#if ${known}: ${e.message}`);
  }
}

class Preprocessor {
  constructor() {
    this.macros = new Map(Object.entries(PREDEFINED).map(([name, value]) => [name, { body: [value] }]));
    this.branches = []; // open #if: on now, done once a branch was taken, live when the #if itself counts
    this.lines = [];
    this.tokens = [];
  }

  get on() {
    return this.branches.every((branch) => branch.on);
  }

  // the lines so far, with the macros as they are now
  flush() {
    if (!this.lines.length) return;
    for (const token of expand(tokenize(this.lines.join('\n')), this.macros)) this.tokens.push(token);
    this.lines = [];
  }

  open(directive, rest) {
    const live = this.on;
    let on = false;
    if (live) {
      this.flush();
      on = directive === 'if'
        ? isTrue(rest, this.macros)
        : this.macros.has(rest.trim().split(/\s/)[0]) === (directive === 'ifdef');
    }
    this.branches.push({ on, done: on, live });
  }

  nextBranch(directive, rest) {
    if (this.on) this.flush();
    const branch = this.branches.at(-1);
    if (directive === 'else') branch.on = !branch.done;
    else branch.on = branch.live && !branch.done && isTrue(rest, this.macros);
    branch.done ||= branch.on;
  }

  close() {
    if (this.on) this.flush();
    this.branches.pop();
  }

  define(rest) {
    this.flush();
    const [, name, hasArgs, args, body] = /^(\w+)(\(([^)]*)\))?\s*(.*)$/.exec(rest) || [];
    if (name)
      this.macros.set(name, { args: hasArgs ? args.split(',').map((a) => a.trim()) : null, body: tokenize(body) });
  }

  undefine(rest) {
    this.flush();
    this.macros.delete(rest.trim());
  }

  line(text) {
    const [, directive, rest] = /^\s*#\s*(\w+)\s*(.*)$/.exec(text) || [];
    if (!directive) {
      if (this.on && text.trim()) this.lines.push(text);
    } else if (/^if(n?def)?$/.test(directive)) this.open(directive, rest);
    else if (directive === 'elif' || directive === 'else') this.nextBranch(directive, rest);
    else if (directive === 'endif') this.close();
    else if (this.on && directive === 'define') this.define(rest);
    else if (this.on && directive === 'undef') this.undefine(rest);
  }
}

export function preprocess(source) {
  const preprocessor = new Preprocessor();
  const text = source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\\\r?\n/g, ' ');
  for (const line of text.split('\n')) preprocessor.line(line.replace(/\/\/.*$/, ''));
  preprocessor.flush();
  return preprocessor.tokens;
}
