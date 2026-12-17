const assert=require('assert');const {parse}=require('./usage');
// Claude-style: "% used"
assert.deepStrictEqual(parse(`Plan usage limits\nCurrent session\nResets in 3 hr 20 min\n45% used\nWeekly limits\nAll models\nResets Thu 9:00 AM\n12% used`),
 {h5:{left:55,reset:'3 hr 20 min'},week:{left:88,reset:'Thu 9:00 AM'}});
// Codex-style: "% left"
assert.deepStrictEqual(parse(`Usage\n5 hour usage limit\n72% left\nResets at 3:44 PM\nWeekly usage limit\n40% remaining\nResets on Dec 21`),
 {h5:{left:72,reset:'3:44 PM'},week:{left:40,reset:'Dec 21'}});
// nothing there
assert.deepStrictEqual(parse('Hello\nNew chat'),{h5:null,week:null});
console.log('parse tests pass');
