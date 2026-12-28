import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

test("Brevo campaign creation omits the tag option rejected by the free plan", async () => {
  const source = await readFile(new URL("./email-marketing.functions.ts", import.meta.url), "utf8");
  const file = ts.createSourceFile("email-marketing.functions.ts", source, ts.ScriptTarget.Latest, true);
  const campaignBodies: ts.ObjectLiteralExpression[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.getText(file) === "brevo" && node.arguments[0]?.getText(file) === '"/emailCampaigns"') {
      const options = node.arguments[1];
      if (options && ts.isObjectLiteralExpression(options)) {
        for (const property of options.properties) {
          if (ts.isPropertyAssignment(property) && property.name.getText(file) === "body" && ts.isObjectLiteralExpression(property.initializer)) {
            campaignBodies.push(property.initializer);
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  assert.equal(campaignBodies.length, 1);
  for (const body of campaignBodies) {
    const fields = body.properties.map((property) => property.name?.getText(file));
    assert.equal(fields.includes("tag"), false);
    assert.equal(fields.includes("recipients"), true);
    assert.equal(fields.includes("scheduledAt"), true);
  }
});