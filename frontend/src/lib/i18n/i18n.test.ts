import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { ENGLISH, PARTS } from "./en";

// Every text people see has to go through t() (or msg(), pageTitle()) and have an English one.
// The admin pages and the legal texts stay in our language, and so does the manifest: browsers fetch it without cookies.
const SRC = path.join(__dirname, "../..");
const OURS_ONLY = [/^app\/dashboard\/admin\//, /^app\/\(legal\)\//, /^app\/manifest\.ts$/, /^lib\/admin/, /^lib\/(places|bih-map)\.ts$/, /^lib\/i18n\//, /\.test\.ts$/, /\.d\.ts$/, /LangToggle\.tsx$/];

/** Attributes and properties whose value is shown or read out */
const SHOWN = /^(aria-label|title|placeholder|alt|label|text|hint|note|subtitle|unit|description|error|name)$/;
const OUR_LETTERS = /[čćžšđČĆŽŠĐ]/;
/** Names and units that are the same in both languages, and anything without a word in it */
const SAME = /^(LogistiX|LogistiX-u|Logisti|X|KM|km|kg|t|m³|cm|L|h|min|BIHAMK|AMS RS|Google|Facebook|Email|email|OK|XP|JPG|PNG|WebP|JIB|IP|\W|\d)*$/;

const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !OURS_ONLY.some((r) => r.test(f)));

function read(file: string) {
  const source = ts.createSourceFile(file, readFileSync(path.join(SRC, file), "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const keys: string[] = [];
  const bare: string[] = [];
  const add = (node: ts.Node, text: string) => bare.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${text.trim().slice(0, 80)}`);

  const visit = (node: ts.Node, translated: boolean) => {
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText(source);
      if (["t", "msg", "pageTitle"].includes(name)) {
        const collect = (arg: ts.Node | undefined) => {
          if (!arg) return;
          if (ts.isStringLiteralLike(arg)) keys.push(arg.text);
          else if (ts.isConditionalExpression(arg)) [arg.whenTrue, arg.whenFalse].forEach(collect);
          else if (ts.isTemplateExpression(arg)) add(arg, `template in ${name}(): use {values}`);
        };
        collect(node.arguments[0]);
        node.arguments.forEach((a, i) => visit(a, translated || i === 0));
        return;
      }
      if (name === "t.n") {
        keys.push(node.arguments.slice(1).map((a) => (ts.isStringLiteralLike(a) ? a.text : "?")).join("|"));
        return;
      }
      if (/^console\./.test(name)) return;
    }
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(source) === "code") return;
    if (!translated) {
      if (ts.isJsxText(node) && !SAME.test(node.text)) add(node, node.text);
      const text = ts.isStringLiteralLike(node) ? node.text : ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) ? node.text : null;
      if (text !== null && !SAME.test(text)) {
        let parent = node.parent;
        while (ts.isConditionalExpression(parent) || ts.isJsxExpression(parent) || ts.isBinaryExpression(parent) || ts.isParenthesizedExpression(parent)) {
          if (ts.isBinaryExpression(parent) && /^([!=]==?|in)$/.test(parent.operatorToken.getText(source))) break;
          if (ts.isConditionalExpression(parent) && parent.condition === node) break;
          parent = parent.parent;
        }
        const shown = (ts.isJsxAttribute(parent) || ts.isPropertyAssignment(parent)) && SHOWN.test(parent.name.getText(source)) && /[A-ZČĆŽŠĐ ]/.test(text) && !/^(bg|text)-/.test(text);
        if (OUR_LETTERS.test(text) || shown || ts.isJsxElement(parent)) add(node, text);
      }
    }
    ts.forEachChild(node, (child) => visit(child, translated));
  };
  visit(source, false);
  return { keys, bare };
}

const found = files.map(read);

/** Fails with the whole list, one per line */
const none = (list: string[]) => expect(list, `\n${list.join("\n")}\n`).toEqual([]);

describe("English", () => {
  it("covers every text in t(), msg() and pageTitle()", () => {
    none([...new Set(found.flatMap((f) => f.keys))].filter((key) => key && !SAME.test(key) && !(key in ENGLISH)));
  });

  it("leaves no text outside t()", () => {
    none(found.flatMap((f) => f.bare));
  });

  it("keeps the same {values} and has no text twice", () => {
    const values = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    none(Object.entries(ENGLISH).filter(([ours, english]) => values(ours) !== values(english) || !english).map(([ours]) => ours));
    const all = Object.values(PARTS).flatMap((part) => Object.keys(part));
    none(all.filter((key, i) => all.indexOf(key) !== i));
  });
});
