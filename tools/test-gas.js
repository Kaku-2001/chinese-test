/*
 * apps-script/Code.gs の動作確認（tools/gas-sim.js で手元で動かします。本物のシートには触りません）。
 * アプリ（index.html）と同じ呼び出し方で、プレビュー → 受験 → 提出 → 結果 の流れを確かめます。
 * 使い方: node tools/test-gas.js
 */
var assert = require('assert');
var sim = require('./gas-sim');

var PREVIEW = 'pvtest1', STUDENT = 'abc234';
function tables() {
  return {
    '設定': [['項目', '値', '説明'], ['講座名', 'テスト講座', ''], ['今週の回', 1, ''], ['受付', true, ''], ['プレビュー用コード', PREVIEW, '']],
    '学生': [['コード', '表示名', 'メモ'], [STUDENT, 'テスト学生', '']],
    '語リスト': [['回', 'コード', '簡体字', '拼音', '意味'],
      [1, '全員', '你好', 'ni3 hao3', 'こんにちは'], [1, '全員', '谢谢', 'xie4xie', 'ありがとう'],
      [1, '全員', '老师', 'lao3shi1', '先生'], [1, '全員', '朋友', 'peng2you', '友達']],
    '読解本文': [['回', 'コード', '本文番号', 'タイトル', '本文', '語注'],
      [1, '全員', 'p1', 'Qing1chao3 xi1hu2lu2', '把西葫芦qu4pi2。A4の紙、mp3、iPhone15、5G、B2B、COVID19。', '去皮qu4pi2 皮をむく\n好吃 hao3chi1 おいしい']],
    '読解設問': [['本文番号', '設問', 'A', 'B', 'C', 'D', '正解', '解説'],
      ['p1', '「qu4pi2」の意味は？', 'pi2をむく', '切る', 'qie1る', 'zhu3', 'A', '去皮 qu4pi2 は「皮をむく」'],
      ['p1', '本文に出てくるのは？', 'A4の紙', 'mp3', 'B2B', 'iPhone15', 'B']],
    '穴埋め': [['回', 'コード', '問題文', 'A', 'B', 'C', 'D', '正解', '解説'],
      ['例', '全員', '见本（　）', 'a', 'b', '', '', 'A', ''],
      [1, '全員', '我昨天买了一（　）新衣服。', '条', '件', '本', '张', 'B', '衣服の量詞は「件」'],
      [1, '全員', '你好的拼音是 ni3（　）。', 'hao3', 'hao4', 'hao1', 'hao2', 'A', '你好 ni3hao3：第3声が続く']],
    '聴解': [['回', 'コード', '音声ファイル名', '問題文', 'A', 'B', 'C', 'D', '正解', '解説'],
      [1, '全員', 'ma1', '声調を選んでください', 'ma1', 'ma2', 'ma3', 'ma4', 'A', '']]
  };
}

// 正解を選んだ答案をつくる（単語は正解がわからないので、1つ目の選択肢を選ぶ）
function answersFor(t) {
  return [
    t.questions.map(function (q) { return { type: q.type, prompt: q.prompt, choice: q.options[0] }; }),
    [{ pid: 'p1', qi: 0, choice: 'píをむく' }, { pid: 'p1', qi: 1, choice: 'mp3' }],
    [{ text: t.cloze[0].text, choice: '件' }, { text: t.cloze[1].text, choice: 'hǎo' }],
    [{ i: 0, choice: 'mā' }]
  ];
}

var gs = sim.load(tables());

// 1) プレビュー：問題の回の一覧
var st = gs.call('api_status', PREVIEW);
assert.ok(st.ok && st.preview, JSON.stringify(st));
assert.ok(st.rounds.indexOf('1') >= 0);

// 2) プレビューで受験：読解・穴埋めの数字つき拼音だけが声調記号になり、正解は送られない
var t = gs.call('api_start', PREVIEW, { round: '1' });
assert.ok(t.ok, JSON.stringify(t));
var p = t.reading[0];
assert.strictEqual(p.title, 'Qīngchǎo xīhúlú');
assert.strictEqual(p.text, '把西葫芦qùpí。A4の紙、mp3、iPhone15、5G、B2B、COVID19。');
assert.deepStrictEqual(p.notes, ['去皮qùpí 皮をむく', '好吃 hǎochī おいしい']);
assert.strictEqual(p.questions[0].text, '「qùpí」の意味は？');
assert.deepStrictEqual(p.questions[0].options, ['píをむく', '切る', 'qiēる', 'zhǔ']);
assert.deepStrictEqual(p.questions[1].options, ['A4の紙', 'mp3', 'B2B', 'iPhone15']);
assert.strictEqual(t.cloze[1].text, '你好的拼音是 nǐ（　）。');
assert.deepStrictEqual(t.cloze[1].options, ['hǎo', 'hào', 'hāo', 'háo']);
assert.strictEqual(t.questions.length, 4);
assert.deepStrictEqual(t.listen[0].options, ['mā', 'má', 'mǎ', 'mà']);
assert.ok(!/"answer"/.test(JSON.stringify(t)), '提出前に正解が送られている');

// 3) プレビューで提出：採点はされるが、何も記録されない
var a = answersFor(t);
var r = gs.call('api_submit', PREVIEW, '1', a[0], a[1], { round: '1' }, a[2], a[3]);
assert.ok(r.ok && r.result.preview, JSON.stringify(r));
assert.deepStrictEqual(r.result.reading[0].questions.map(function (q) { return q.ok; }), [true, true]);
// 読解の解説（「読解設問」H列・任意）は結果だけに出る。空欄なら空
assert.deepStrictEqual(r.result.reading[0].questions.map(function (q) { return q.note; }), ['去皮 qùpí は「皮をむく」', '']);
assert.deepStrictEqual(r.result.cloze.map(function (q) { return q.ok; }), [true, true]);
assert.strictEqual(r.result.cloze[1].note, '你好 nǐhǎo：第3声が続く');
assert.ok(r.result.listen[0].ok);
['提出', '読解提出', '穴埋め提出', '聴解提出'].forEach(function (n) {
  assert.ok(!gs.sheets[n] || gs.sheets[n].length <= 1, n + ' に記録されている');
});

// 4) 学生として受験・提出・結果
st = gs.call('api_status', STUDENT);
assert.ok(st.ok && !st.submitted && st.countReading === 2 && st.countCloze === 2 && st.countListen === 1, JSON.stringify(st));
t = gs.call('api_start', STUDENT);
a = answersFor(t);
r = gs.call('api_submit', STUDENT, '1', a[0], a[1], null, a[2], a[3]);
assert.ok(r.ok && !r.result.preview, JSON.stringify(r));
assert.deepStrictEqual(r.result.reading[0].questions.map(function (q) { return q.ok; }), [true, true]);
var rd = gs.sheets['読解明細'];
assert.strictEqual(rd.length, 3);
assert.strictEqual(rd[1][5], '「qùpí」の意味は？');
assert.strictEqual(rd[1][6], 'píをむく');
assert.strictEqual(rd[1][8], '○');
var cd = gs.sheets['穴埋め明細'];
assert.strictEqual(cd.length, 3);
assert.deepStrictEqual(cd[2].slice(4), ['你好的拼音是 nǐ（　）。', 'hǎo', 'hǎo', '○']);

var res = gs.call('api_result', STUDENT, '1');
assert.ok(res.ok, JSON.stringify(res));
assert.strictEqual(res.result.reading[0].title, 'Qīngchǎo xīhúlú');
assert.deepStrictEqual(res.result.reading[0].notes, ['去皮qùpí 皮をむく', '好吃 hǎochī おいしい']);
assert.deepStrictEqual(res.result.reading[0].questions.map(function (q) { return q.ok; }), [true, true]);
assert.deepStrictEqual(res.result.reading[0].questions.map(function (q) { return q.note; }), ['去皮 qùpí は「皮をむく」', '']);
assert.deepStrictEqual(res.result.cloze.map(function (q) { return [q.ok, q.note]; }),
  [[true, '衣服の量詞は「件」'], [true, '你好 nǐhǎo：第3声が続く']]);
assert.strictEqual(res.result.total, 4 + 2 + 2 + 1);

// 拼音を直す前に記録された行（問題文が数字のまま）でも、結果画面に解説が出る
cd[2][4] = '你好的拼音是 ni3（　）。';
res = gs.call('api_result', STUDENT, '1');
assert.strictEqual(res.result.cloze[1].note, '你好 nǐhǎo：第3声が続く');

// 5) 同じ回は2回提出できない
st = gs.call('api_status', STUDENT);
assert.ok(st.submitted);
r = gs.call('api_submit', STUDENT, '1', a[0], a[1], null, a[2], a[3]);
assert.ok(!r.ok && /提出済み/.test(r.error), JSON.stringify(r));
assert.strictEqual(gs.sheets['読解明細'].length, 3);

// 前の画面（doGet）：スピーキングのシートがなければ、今までどおりの画面
assert.strictEqual(gs.ctx.doGet().html, 'TEMPLATE:Index');

// 6) スピーキング：指定した拼音を発音して録音し、ドライブに保存して、先生の評価を結果に出す
var tb = tables();
tb['スピーキング'] = [['回', 'コード', '課題', '補足', 'お手本', '秒'],
  ['例', '全員', '见本', '', '', ''],
  [1, '全員', 'ni3hao3', '你好', 'nihao', 30],
  [1, '全員', 'lv4 nv3', 'ü の発音', '', 999],
  [2, '全員', '第2回は話すだけ', '', '', '']];
gs = sim.load(tb);
st = gs.call('api_status', STUDENT);
assert.ok(st.ok && st.countSpeak === 2 && st.count === 4 + 2 + 2 + 1 + 2, JSON.stringify(st));
t = gs.call('api_start', STUDENT);
assert.deepStrictEqual(t.speak, [{ text: 'nǐhǎo', hint: '你好', sec: 30 }, { text: 'lǜ nǚ', hint: 'ü の発音', sec: 180 }]); // お手本はテスト中には送らない
var rec = Buffer.from('fake-recording').toString('base64');
// 壊れたデータは、何も記録せずに断る
r = gs.call('api_submit', STUDENT, '1', [], [], null, [], [], [{ i: 0, mime: 'audio/webm', data: '%%%' }]);
assert.ok(!r.ok && /録り直/.test(r.error), JSON.stringify(r));
assert.ok(!gs.sheets['スピーキング提出'] || gs.sheets['スピーキング提出'].length <= 1);
assert.ok(!gs.call('api_status', STUDENT).submitted);
// プレビューは保存しない
r = gs.call('api_submit', PREVIEW, '1', [], [], { round: '1' }, [], [], [{ i: 0, mime: 'audio/webm;codecs=opus', data: rec }]);
assert.ok(r.ok && r.result.preview, JSON.stringify(r));
assert.deepStrictEqual(r.result.speak.map(function (q) { return q.recorded; }), [true, false]);
assert.ok(/音声フォルダ/.test(r.result.speak[0].modelError), JSON.stringify(r.result.speak[0])); // プレビューでは、お手本を読めない理由を出す
assert.ok(!('modelError' in r.result.speak[1]));
assert.strictEqual(Object.keys(gs.drive.files).length, 0);
// 学生の提出：1つ目だけ録音あり
r = gs.call('api_submit', STUDENT, '1', [], [], null, [], [], [{ i: 0, mime: 'audio/mp4', data: rec }]);
assert.ok(r.ok, JSON.stringify(r));
var files = Object.keys(gs.drive.files).map(function (k) { return gs.drive.files[k]; });
assert.strictEqual(files.length, 1);
assert.strictEqual(files[0].name, '第1回_テスト学生_' + STUDENT + '_1.m4a');
assert.strictEqual(Buffer.from(files[0].bytes).toString(), 'fake-recording');
assert.strictEqual(gs.drive.folders[files[0].folder].name, 'テスト学生_' + STUDENT); // 学生ごとのフォルダ
var setRow = gs.sheets['設定'].filter(function (x) { return x[0] === '録音フォルダ'; })[0];
assert.ok(setRow && /folders\//.test(setRow[1]), '録音フォルダが「設定」に書かれていない');
var sd = gs.sheets['スピーキング提出'];
assert.strictEqual(sd.length, 3);
assert.deepStrictEqual(sd[1].slice(4), ['nǐhǎo', files[0].api.getUrl(), '', '']);
assert.deepStrictEqual(sd[2].slice(4), ['lǜ nǚ', '（録音なし）', '', '']);
// 先生が評価を書くと、結果画面に出る（スピーキングは点数に入らない）
sd[1][6] = '8/10'; sd[1][7] = '声調がきれいです';
res = gs.call('api_result', STUDENT, '1');
assert.ok(res.ok, JSON.stringify(res));
assert.strictEqual(res.result.total, 4 + 2 + 2 + 1); // 点数は単語・読解・穴埋め・聴解だけ
assert.deepStrictEqual(res.result.speak.map(function (q) { return [q.text, q.hint, q.recorded, q.grade, q.comment, !!q.audio]; }),
  [['nǐhǎo', '你好', true, '8/10', '声調がきれいです', true], ['lǜ nǚ', 'ü の発音', false, '', '', false]]);
assert.ok(res.result.speak[0].modelError && !/音声フォルダ/.test(res.result.speak[0].modelError)); // 学生には一般的な文だけ
assert.strictEqual(Buffer.from(res.result.speak[0].audio.data, 'base64').toString(), 'fake-recording');
st = gs.call('api_status', STUDENT);
assert.ok(st.submitted && st.history[0].speak === 2, JSON.stringify(st));
r = gs.call('api_submit', STUDENT, '1', [], [], null, [], [], [{ i: 0, mime: 'audio/mp4', data: rec }]);
assert.ok(!r.ok && /提出済み/.test(r.error));
// 次の回も同じ学生のフォルダに入る
gs.sheets['設定'][2][1] = 2;
r = gs.call('api_submit', STUDENT, '2', [], [], null, [], [], [{ i: 0, mime: 'audio/webm', data: rec }]);
assert.ok(r.ok, JSON.stringify(r));
var f2 = Object.keys(gs.drive.files).map(function (k) { return gs.drive.files[k]; }).filter(function (f) { return /^第2回/.test(f.name); });
assert.strictEqual(f2.length, 1);
assert.strictEqual(f2[0].folder, files[0].folder);
gs.sheets['設定'][2][1] = 1;
// スピーキングだけの回：プレビューの回の一覧に出る
assert.ok(gs.call('api_status', PREVIEW).rounds.indexOf('2') >= 0);
t = gs.call('api_start', PREVIEW, { round: '2' });
assert.ok(t.ok && t.speak.length === 1 && t.speak[0].sec === 20, JSON.stringify(t));

// スピーキングのシートがあるクラスでは、前の画面はアプリへの案内だけになる
var g = gs.ctx.doGet().html;
assert.ok(/テストはアプリで受けてください/.test(g) && /先生から届いたアプリのURL/.test(g), g);
gs.sheets['設定'].push(['アプリのURL', 'https://example.github.io/app/?c=x&y="1"', '']);
g = gs.ctx.doGet().html;
assert.ok(g.indexOf('href="https://example.github.io/app/?c=x&amp;y=&quot;1&quot;" target="_top"') >= 0, g);

// 「コード」欄に何人分も書ける（「,」「、」「，」やスペースで区切る）。書いていない学生には出ない
tb = tables();
tb['学生'].push(['def567', '学生2', ''], ['ghi890', '学生3', '']);
tb['語リスト'].push([1, 'ABC234, def567', '吃饭', 'chi1 fan4', 'ご飯を食べる'], [1, 'def567、ghi890', '学习', 'xue2xi2', '勉強する'],
  [1, 'abc2345', '明天', 'ming2tian1', '明日']);
tb['穴埋め'].push([1, 'ｄｅｆ５６７　abc234', '他（　）了。', '来', '去', '', '', 'A', '']);
tb['聴解'].push([1, 'abc234，ghi890', 'ma2', '', 'ma1', 'ma2', '', '', 'B', '']);
tb['スピーキング'] = [['回', 'コード', '課題', '補足', 'お手本', '秒'], [1, 'abc234,def567', 'ni3hao3', '', '', ''], [1, 'ghi890', 'xie4xie', '', '', '']];
gs = sim.load(tb);
function counts(code) {
  var x = gs.call('api_status', code);
  assert.ok(x.ok, JSON.stringify(x));
  return [x.countWords, x.countCloze, x.countListen, x.countReading, x.countSpeak];
}
assert.deepStrictEqual(counts(STUDENT), [5, 3, 2, 2, 1]);
assert.deepStrictEqual(counts('def567'), [6, 3, 1, 2, 1]);
assert.deepStrictEqual(counts('ghi890'), [5, 2, 2, 2, 1]);
t = gs.call('api_start', PREVIEW, { round: '1', as: 'def567' });
assert.ok(t.ok && t.questions.length === 6 && t.cloze.length === 3 && t.listen.length === 1, JSON.stringify(t)); // プレビューで学生を選んだときも同じ

// 7) 並べ替え：語順の違う文から、正しくないもの（「選ぶもの」が「正しくない」の行）を1つ選ぶ
tb = tables();
tb['並べ替え'] = [['回', 'コード', '文①', '文②', '文③', '文④', '正しくない文', '解説'],
  ['例', '全員', '见本1', '见本2', '', '', 1, ''],
  [1, '全員', '我把作业写完了。', '我把写完作业了。', '作业我写完了。', '我写完作业了。', 2, '「把」の語順', '正しくない'],
  [1, '全員', '我在图书馆看书。', '我看书在图书馆。', '', '我昨天在图书馆看书了。', '②', '', ' 正しくない '],
  [1, '全員', '正解の番号がない', 'b', '', '', '', ''],
  [1, 'zzz999', 'ほかの学生だけ', 'b', '', '', 1, '']];
gs = sim.load(tb);
assert.ok(gs.call('api_status', PREVIEW).rounds.indexOf('例') >= 0);
st = gs.call('api_status', STUDENT);
assert.ok(st.ok && st.countOrder === 2 && st.count === 4 + 2 + 2 + 1 + 2, JSON.stringify(st));
t = gs.call('api_start', STUDENT);
assert.deepStrictEqual(t.order, [{ options: ['我把作业写完了。', '我把写完作业了。', '作业我写完了。', '我写完作业了。'], pick: '正しくない', ja: '' },
  { options: ['我在图书馆看书。', '我看书在图书馆。', '我昨天在图书馆看书了。'], pick: '正しくない', ja: '' }]); // 空の文③は飛ばし、正解は送らない
a = answersFor(t);
var oa = [{ i: 0, choice: '我把写完作业了。' }, { i: 1, choice: '我在图书馆看书。' }];
r = gs.call('api_submit', PREVIEW, '1', a[0], a[1], { round: '1' }, a[2], a[3], [], oa);
assert.ok(r.ok && r.result.preview, JSON.stringify(r));
assert.deepStrictEqual(r.result.order.map(function (q) { return [q.ok, q.answer, q.choice]; }), [[true, 1, 1], [false, 1, 0]]);
assert.ok(!gs.sheets['並べ替え提出'] || gs.sheets['並べ替え提出'].length <= 1);
// 古い画面（並べ替えの答えを送らない）からの提出は、並べ替えが未回答になる
r = gs.call('api_submit', PREVIEW, '1', a[0], a[1], { round: '1' }, a[2], a[3], []);
assert.deepStrictEqual(r.result.order.map(function (q) { return [q.ok, q.choice]; }), [[false, -1], [false, -1]]);
r = gs.call('api_submit', STUDENT, '1', a[0], a[1], null, a[2], a[3], [], [oa[0]]);
assert.ok(r.ok, JSON.stringify(r));
var od = gs.sheets['並べ替え明細'];
assert.strictEqual(od.length, 3);
assert.deepStrictEqual(od[1].slice(4), ['① 我把作业写完了。\n② 我把写完作业了。\n③ 作业我写完了。\n④ 我写完作业了。', '② 我把写完作业了。', '② 我把写完作业了。', '○', '正しくない']);
assert.deepStrictEqual(od[2].slice(5), ['② 我看书在图书馆。', '（未回答）', '×', '正しくない']);
assert.deepStrictEqual(gs.sheets['並べ替え提出'][1].slice(4, 6), [1, 2]);
res = gs.call('api_result', STUDENT, '1');
assert.ok(res.ok, JSON.stringify(res));
assert.deepStrictEqual(res.result.order, [
  { options: ['我把作业写完了。', '我把写完作业了。', '作业我写完了。', '我写完作业了。'], answer: 1, choice: 1, ok: true, note: '「把」の語順', pick: '正しくない', ja: '' },
  { options: ['我在图书馆看书。', '我看书在图书馆。', '我昨天在图书馆看书了。'], answer: 1, choice: -1, ok: false, note: '', pick: '正しくない', ja: '' }]);
// 「選ぶもの」の欄がない、前の版で記録した行は、正しくない文を選ぶ問題として表示する
od[1].length = 8;
assert.strictEqual(gs.call('api_result', STUDENT, '1').result.order[0].pick, '正しくない');
assert.strictEqual(res.result.total, 4 + 2 + 2 + 1 + 2);
assert.ok(gs.call('api_status', STUDENT).submitted);
// 「選ぶもの」が空（または「正しい」）の行は、正しい文を選ぶ問題。番号は正しい文の番号
tb = tables();
tb['並べ替え'] = [['回', 'コード', '文①', '文②', '文③', '文④', '答えの文', '解説', '選ぶもの'],
  [1, '全員', '我把写完作业了。', '我把作业写完了。', '我把作业完写了。', '把我作业写完了。', 2, '', ''],
  [1, '全員', '我在图书馆看书。', '我看书在图书馆。', '', '', 1, '', '正しい']];
gs = sim.load(tb);
t = gs.call('api_start', STUDENT);
assert.deepStrictEqual(t.order.map(function (q) { return q.pick; }), ['正しい', '正しい']);
a = answersFor(t);
r = gs.call('api_submit', STUDENT, '1', a[0], a[1], null, a[2], a[3], [], [{ i: 0, choice: '我把作业写完了。' }, { i: 1, choice: '我看书在图书馆。' }]);
assert.deepStrictEqual(r.result.order.map(function (q) { return [q.ok, q.pick]; }), [[true, '正しい'], [false, '正しい']]);
assert.deepStrictEqual(gs.sheets['並べ替え明細'][1].slice(5), ['② 我把作业写完了。', '② 我把作业写完了。', '○', '正しい']);
assert.strictEqual(gs.call('api_result', STUDENT, '1').result.order[1].pick, '正しい');
// 「日本語訳」（J列）を書いた行は、テスト中と結果画面に意味を出す。J列がない前のシートでもそのまま動く
tb = tables();
tb['並べ替え'] = [['回', 'コード', '文①', '文②', '文③', '文④', '答えの文', '解説', '選ぶもの', '日本語訳'],
  [1, '全員', '我拿给把照片朋友看了。', '我把照片拿给朋友看了。', '', '', 2, '', '', ' 私は写真を友だちに見せてあげました。 '],
  [1, '全員', '我在图书馆看书。', '我看书在图书馆。', '', '', 1, '', '', '']];
gs = sim.load(tb);
t = gs.call('api_start', STUDENT);
assert.deepStrictEqual(t.order.map(function (q) { return q.ja; }), ['私は写真を友だちに見せてあげました。', '']);
a = answersFor(t);
r = gs.call('api_submit', STUDENT, '1', a[0], a[1], null, a[2], a[3], [], [{ i: 0, choice: '我把照片拿给朋友看了。' }]);
assert.deepStrictEqual(r.result.order.map(function (q) { return [q.ok, q.ja]; }), [[true, '私は写真を友だちに見せてあげました。'], [false, '']]);
assert.deepStrictEqual(gs.call('api_result', STUDENT, '1').result.order.map(function (q) { return q.ja; }), ['私は写真を友だちに見せてあげました。', '']);
assert.strictEqual(gs.sheets['並べ替え明細'][1].length, 9); // 明細の列は増やさない
// 並べ替えのシートがあるクラスでも、前の画面はアプリへの案内だけ（録音の文は出さない）
g = gs.ctx.doGet().html;
assert.ok(/テストはアプリで受けてください/.test(g) && !/スピーキング/.test(g), g);

// 8) イラスト：組ごとの絵（A〜F）を見て、文に合う絵を選ぶ
tb = tables();
tb['イラストの絵'] = [['回', '組', '絵A', '絵B', '絵C', '絵D', '絵E', '絵F'],
  ['例', 1, 'x', 'y', '', '', '', ''],
  [1, 1, 'run', 'basket.png', 'doctor', '', 'shirt', ''],
  [1, '２', 'tea', 'big.jpg', '', '', '', ''],
  [1, 3, 'only-one', '', '', '', '', '']];
tb['イラスト'] = [['回', 'コード', '組', '文', '拼音', '正解', '解説'],
  ['例', '全員', 1, '见本', '', 'A', ''],
  [1, '全員', 1, '儿子，跑慢点儿，等等我。', 'Er2zi, pao3 man4 dian3r, deng3deng wo3.', 'a', '「跑」＝走る'],
  [1, '全員', '', '每个星期六，我都去打篮球。', '', 'Ｂ', ''],
  [1, '全員', 1, '这件衣服能不能再便宜一些？', '', 'E', ''],
  [1, '全員', 1, '正解の絵がない', '', 'D', ''],
  [1, '全員', 2, '我想喝茶。', '', 'A', ''],
  [1, '全員', 3, '絵が1枚だけの組', '', 'A', ''],
  [1, 'zzz999', 1, 'ほかの学生だけ', '', 'A', '']];
gs = sim.load(tb);
var imgDir = gs.ctx.DriveApp.createFolder('画像');
var png = Buffer.from('fake-png');
['run.png', 'basket.png', 'doctor.jpg', 'shirt.webp', 'tea.gif'].forEach(function (n) { imgDir.createFile({ name: n, mime: 'image/png', bytes: Array.from(png) }); });
imgDir.createFile({ name: 'big.jpg', mime: 'image/jpeg', bytes: new Array(1024 * 1024 + 1).fill(0) });
gs.sheets['設定'].push(['画像フォルダ', imgDir.getUrl(), '']);
assert.ok(gs.call('api_status', PREVIEW).rounds.indexOf('1') >= 0);
st = gs.call('api_status', STUDENT);
assert.ok(st.ok && st.countPic === 4 && st.count === 4 + 2 + 2 + 1 + 4, JSON.stringify(st));
t = gs.call('api_start', STUDENT);
assert.ok(t.ok, JSON.stringify(t));
assert.strictEqual(t.pic.length, 2); // 絵が1枚だけの組は出さない
assert.deepStrictEqual(t.pic[0].questions, [
  { text: '儿子，跑慢点儿，等等我。', pinyin: 'Érzi, pǎo màn diǎnr, děngdeng wǒ.' },
  { text: '每个星期六，我都去打篮球。', pinyin: '' },
  { text: '这件衣服能不能再便宜一些？', pinyin: '' }]); // 正解の絵がない行は出さない。正解は送らない
assert.deepStrictEqual(t.pic[0].images.map(function (im) { return [im.letter, !!im.image, im.error]; }),
  [['A', true, ''], ['B', true, ''], ['C', true, ''], ['E', true, '']]);
assert.strictEqual(Buffer.from(t.pic[0].images[0].image.data, 'base64').toString(), 'fake-png');
assert.strictEqual(t.pic[0].images[3].image.mime, 'image/webp');
assert.ok(t.pic[1].images[1].error && !/1MB/.test(t.pic[1].images[1].error)); // 学生には一般的な文だけ
assert.ok(!/"answer"|"file"|run\.png/.test(JSON.stringify(t.pic)), '提出前に正解やファイル名が送られている');
var pv = gs.call('api_start', PREVIEW, { round: '1' });
assert.ok(/1MB/.test(pv.pic[1].images[1].error), JSON.stringify(pv.pic[1].images[1])); // プレビューでは理由を出す
a = answersFor(t);
var pa = [{ g: 0, i: 0, choice: 'A' }, { g: 0, i: 1, choice: 'c' }, { g: 1, i: 0, choice: 'A' }];
r = gs.call('api_submit', PREVIEW, '1', a[0], a[1], { round: '1' }, a[2], a[3], [], [], pa);
assert.ok(r.ok && r.result.preview, JSON.stringify(r));
assert.deepStrictEqual(r.result.pic.map(function (g) { return g.questions.map(function (q) { return [q.ok, q.answer, q.choice]; }); }),
  [[[true, 'A', 'A'], [false, 'B', 'C'], [false, 'E', '']], [[true, 'A', 'A']]]);
assert.ok(!gs.sheets['イラスト提出'] || gs.sheets['イラスト提出'].length <= 1);
// 古い画面（イラストの答えを送らない）からの提出は、未回答になる
r = gs.call('api_submit', PREVIEW, '1', a[0], a[1], { round: '1' }, a[2], a[3], [], []);
assert.deepStrictEqual(r.result.pic[0].questions.map(function (q) { return q.ok; }), [false, false, false]);
r = gs.call('api_submit', STUDENT, '1', a[0], a[1], null, a[2], a[3], [], [], pa);
assert.ok(r.ok, JSON.stringify(r));
var pd = gs.sheets['イラスト明細'];
assert.strictEqual(pd.length, 5);
assert.deepStrictEqual(pd[1].slice(4), ['1', '儿子，跑慢点儿，等等我。', 'A', 'A', '○']);
assert.deepStrictEqual(pd[3].slice(4), ['1', '这件衣服能不能再便宜一些？', 'E', '（未回答）', '×']);
assert.deepStrictEqual(gs.sheets['イラスト提出'][1].slice(4, 6), [2, 4]);
res = gs.call('api_result', STUDENT, '1');
assert.ok(res.ok, JSON.stringify(res));
assert.strictEqual(res.result.total, 4 + 2 + 2 + 1 + 4);
assert.deepStrictEqual(res.result.pic.map(function (g) { return g.gid; }), ['1', '2']);
assert.deepStrictEqual(res.result.pic[0].questions[0], { text: '儿子，跑慢点儿，等等我。', pinyin: 'Érzi, pǎo màn diǎnr, děngdeng wǒ.', answer: 'A', choice: 'A', ok: true, note: '「跑」＝走る' });
assert.deepStrictEqual(res.result.pic[0].images.map(function (im) { return im.letter; }), ['A', 'B', 'C', 'E']);
assert.ok(res.result.pic[0].images[0].image);
assert.ok(gs.call('api_status', STUDENT).submitted);
// イラストのシートがあるクラスでは、前の画面はアプリへの案内だけ
assert.ok(/テストはアプリで受けてください/.test(gs.ctx.doGet().html));
// イラストだけの回でも受けられる。画像フォルダが空なら、プレビューではその理由を出す
tb = { '設定': tables()['設定'], '学生': tables()['学生'], 'イラストの絵': tb['イラストの絵'], 'イラスト': tb['イラスト'] };
gs = sim.load(tb);
t = gs.call('api_start', STUDENT);
assert.ok(t.ok && t.pic.length === 2, JSON.stringify(t));
assert.ok(/画像フォルダ/.test(gs.call('api_start', PREVIEW, { round: '1' }).pic[0].images[0].error));

// 語リストの「形式（任意）」：書いた語はその形式だけで出る（表記ゆれも読む）。書いていない語・読めない値は「設定」どおり
tb = tables();
tb['語リスト'][0].push('形式（任意）');
tb['語リスト'].push([1, '全員', '学生', 'xue2sheng5', '学生', '拼音→中'], [1, '全員', '中午', 'zhong1wu3', 'お昼', 'ピンイン -> 中国語'],
  [1, '全員', '下午', 'xia4wu3', '午後', '中→日、日→中'], [1, '全員', '好久不见', 'hao3jiu3bu2jian4', '久しぶり', 'なんでも']);
gs = sim.load(tb);
for (var rep = 0; rep < 30; rep++) {
  t = gs.call('api_start', PREVIEW, { round: '1' });
  assert.strictEqual(t.questions.length, 8);
  var qs = t.questions.filter(function (q) { return q.prompt === 'xuésheng' || q.prompt === 'zhōngwǔ'; });
  assert.strictEqual(qs.length, 2, JSON.stringify(t.questions));
  qs.forEach(function (q) { assert.strictEqual(q.type, 'ph'); });
  var xw = t.questions.filter(function (q) { return q.prompt === '下午' || q.prompt === '午後'; });
  assert.strictEqual(xw.length, 1);
  assert.ok(xw[0].type === 'hm' || xw[0].type === 'mh', xw[0].type);
}
r = gs.call('api_submit', PREVIEW, '1', t.questions.map(function (q) { return { type: q.type, prompt: q.prompt, choice: q.prompt === 'xuésheng' ? '学生' : q.options[0] }; }), [], { round: '1' }, [], []);
assert.ok(r.ok && r.result.items.filter(function (d) { return d.hanzi === '学生'; })[0].ok, JSON.stringify(r));

// 10) 過去の結果に全部の選択肢を出す
gs = sim.load(tables());
t = gs.call('api_start', STUDENT);
a = answersFor(t);
a[0] = t.questions.map(function (q) { return { type: q.type, prompt: q.prompt, choice: q.options[1], options: q.options }; });
a[1][0].choice = '切る'; // 読解の1問目はわざとまちがえる
r = gs.call('api_submit', STUDENT, '1', a[0], a[1], null, a[2], a[3]);
assert.ok(r.ok, JSON.stringify(r));
assert.strictEqual(r.result.items.length, 4);
r.result.items.forEach(function (d, i) { assert.deepStrictEqual(d.options, t.questions[i] && t.questions.filter(function (q) { return q.prompt === d[{ h: 'hanzi', p: 'pinyin', m: 'meaning' }[d.type.charAt(0)]]; })[0].options); });
assert.deepStrictEqual(r.result.cloze[1].options, ['hǎo', 'hào', 'hāo', 'háo']);
assert.deepStrictEqual(r.result.listen[0].options, ['mā', 'má', 'mǎ', 'mà']);
assert.deepStrictEqual(r.result.reading[0].questions[0].options, ['píをむく', '切る', 'qiēる', 'zhǔ']);
var dd = gs.sheets['解答明細'];
assert.strictEqual(dd[0][10], '選択肢');
assert.strictEqual(dd[1][10].split('\n').length, 4);
res = gs.call('api_result', STUDENT, '1');
assert.ok(res.ok, JSON.stringify(res));
res.result.items.forEach(function (d, i) { assert.deepStrictEqual(d.options, r.result.items[i].options); });
assert.deepStrictEqual(res.result.cloze.map(function (q) { return q.options; }), [['条', '件', '本', '张'], ['hǎo', 'hào', 'hāo', 'háo']]);
assert.deepStrictEqual(res.result.listen[0].options, ['mā', 'má', 'mǎ', 'mà']);
assert.deepStrictEqual(res.result.reading[0].questions[0].options, ['píをむく', '切る', 'qiēる', 'zhǔ']);
assert.strictEqual(res.result.reading[0].questions[0].choice, '切る');
// 「選択肢」の列がない前の記録では、単語の選択肢は出さない（ほかの形式は問題シートから出す）
dd.forEach(function (row) { row.length = 10; });
res = gs.call('api_result', STUDENT, '1');
res.result.items.forEach(function (d) { assert.deepStrictEqual(d.options, []); });
// 問題シートを書き換えて正解が選択肢にない古い記録には、選択肢を出さない
gs.sheets['穴埋め'][2] = [1, '全員', '我昨天买了一（　）新衣服。', '条', '个', '本', '张', 'B', ''];
res = gs.call('api_result', STUDENT, '1');
assert.deepStrictEqual(res.result.cloze[0].options, []);
// 古い画面（選択肢を送らない）からの提出でも記録できる
gs = sim.load(tables());
t = gs.call('api_start', STUDENT); a = answersFor(t);
r = gs.call('api_submit', STUDENT, '1', a[0], a[1], null, a[2], a[3]);
assert.ok(r.ok && r.result.items.every(function (d) { return d.options.length === 0; }), JSON.stringify(r));
assert.strictEqual(gs.sheets['解答明細'][1][10], '');

// 11) 複数の回：今週の回より前の、まだ受けていない回も選んで受けられる（どの回も1回だけ）
function multi(setting, back) {
  var tb = tables();
  tb['設定'][2][1] = setting;
  if (back !== undefined) tb['設定'].push(['前の回も受けられる', back, '']);
  tb['語リスト'].push([2, '全員', '再见', 'zai4jian4', 'さようなら'], [2, '全員', '学生', 'xue2sheng', '学生'],
    [3, '全員', '中国', 'zhong1guo2', '中国'], [3, '全員', '日本', 'ri4ben3', '日本'],
    [4, 'zzzzzz', '苹果', 'ping2guo3', 'りんご'], ['例', '全員', '见本', 'jian4ben3', '見本']);
  return sim.load(tb);
}
function roundsOf(st) { return st.rounds.map(function (x) { return x.round + (x.current ? '*' : ''); }); }
// 「前の回も受けられる」の行がなければオン。今週の回が先、前の回は古い順。自分に問題のない回・「例」は出ない
gs = multi(3);
st = gs.call('api_status', STUDENT);
assert.deepStrictEqual(roundsOf(st), ['3*', '1', '2'], JSON.stringify(st.rounds));
assert.strictEqual(st.round, '3');
assert.strictEqual(st.rounds[2].countWords, 2);
assert.strictEqual(st.rounds[1].count, 4 + 2 + 2 + 1);
// 前の回を受けて提出：その回として記録され、一覧から消える
t = gs.call('api_start', STUDENT, { round: '2' });
assert.ok(t.ok && t.round === '2' && t.questions.length === 2, JSON.stringify(t));
r = gs.call('api_submit', STUDENT, '2', t.questions.map(function (q) { return { type: q.type, prompt: q.prompt, choice: q.options[0] }; }), [], null, [], []);
assert.ok(r.ok && r.result.round === '2', JSON.stringify(r));
assert.strictEqual(gs.sheets['提出'][1][1], '2');
st = gs.call('api_status', STUDENT);
assert.deepStrictEqual(roundsOf(st), ['3*', '1']);
assert.ok(!st.submitted);
r = gs.call('api_submit', STUDENT, '2', [], [], null, [], []);
assert.ok(!r.ok && /提出済み/.test(r.error), JSON.stringify(r));
assert.ok(!gs.call('api_start', STUDENT, { round: '2' }).ok);
// 今週の回より後の回・「例」・自分に問題のない回は受けられない
assert.ok(!gs.call('api_start', STUDENT, { round: '4' }).ok);
assert.ok(!gs.call('api_start', STUDENT, { round: '例' }).ok);
r = gs.call('api_submit', STUDENT, '4', [], [], null, [], []);
assert.ok(!r.ok, JSON.stringify(r));
// 古い画面（回を送らない）は今週の回を受ける
t = gs.call('api_start', STUDENT);
assert.ok(t.ok && t.round === '3', JSON.stringify(t));
// 「前の回も受けられる」がオフなら、今週の回だけ（今までどおり）
gs = multi(3, false);
st = gs.call('api_status', STUDENT);
assert.deepStrictEqual(roundsOf(st), ['3*']);
assert.ok(!gs.call('api_start', STUDENT, { round: '1' }).ok);
assert.ok(!gs.call('api_submit', STUDENT, '1', [], [], null, [], []).ok);
// 今週の回に何回分も書ける（「1,3」「1-2」「１〜３」）。最後の回が「今週の回」
gs = multi('1,3', false);
st = gs.call('api_status', STUDENT);
assert.deepStrictEqual(roundsOf(st), ['1*', '3*']);
assert.strictEqual(st.round, '3');
assert.ok(gs.call('api_start', STUDENT, { round: '1' }).ok && !gs.call('api_start', STUDENT, { round: '2' }).ok);
assert.deepStrictEqual(roundsOf(multi('1-2', false).call('api_status', STUDENT)), ['1*', '2*']);
assert.deepStrictEqual(roundsOf(multi('１〜３', false).call('api_status', STUDENT)), ['1*', '2*', '3*']);
// 受付がオフなら、どの回も受けられない
gs = multi(3);
gs.sheets['設定'][3][1] = false;
st = gs.call('api_status', STUDENT);
assert.deepStrictEqual(st.rounds, []);
assert.ok(!gs.call('api_start', STUDENT, { round: '1' }).ok);
// プレビューは今までどおり、どの回でも
gs = multi(3);
st = gs.call('api_status', PREVIEW);
assert.deepStrictEqual(st.rounds, ['1', '2', '3', '4', '例']);
assert.ok(gs.call('api_start', PREVIEW, { round: '4', as: 'zzzzzz' }).ok);

console.log('OK   apps-script/Code.gs（手元のシミュレーション）');
