#!/usr/bin/env node
/* Key-idea checklist check for the one written answer that sits in a pre-lab (2026-12-02): Exp 7b's hazard answer.
   The discussion boxes of all 12 labs are checked inside each lab's own tools/check-<lab>.js (tools/ideas-case.js), after
   its careful robots finish, because the questions need a finished student's data. The hazard answer needs none.
   Run from github/:  NODE_PATH=node_modules ~/.local/node/bin/node virtuallabs/tools/check-ideas.js */
const path=require('path');
const {chromium}=require('playwright');
const ideasCase=require('./ideas-case');
let fails=0;const fail=m=>{fails++;console.log('FAIL '+m)};
(async()=>{const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:375,height:812},hasTouch:true});
 const page=await ctx.newPage();const URL='file://'+path.resolve(__dirname,'..','hess','index.html');
 await page.route(/youtube|script\.google|ytimg/,r=>r.abort());
 await page.goto(URL);await page.evaluate(()=>localStorage.clear());await page.goto(URL);await page.waitForTimeout(100);
 await ideasCase(page,{lab:'hess',url:URL,fail,where:'haz'});
 await browser.close();
 console.log(fails?`check-ideas: ${fails} problem(s)`:'check-ideas: OK (Exp 7b pre-lab hazard answer)');process.exit(fails?1:0)})().catch(e=>{console.log('FAIL '+e.message);process.exit(1)});
