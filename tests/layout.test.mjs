import assert from 'node:assert'
import * as lay from '../shared/layout.js'

let n = 0
function t(name, f) { f(); n++; console.log('ok  ' + name) }
const CX = 198, SZ = 60, STEP = 64

t('высота: допустимые значения как есть, мусор — весь экран', () => {
  assert.equal(lay.cleanH(450), 450)
  assert.equal(lay.cleanH('480'), 480)
  assert.equal(lay.cleanH(100), lay.FULL_H)
  assert.equal(lay.cleanH(9999), lay.FULL_H)
  assert.equal(lay.cleanH(undefined), lay.FULL_H)
})

t('три равные строки экрана', () => {
  assert.equal(lay.rowH(514), 171)
  assert.equal(lay.rowH(450), 150)
})

t('нижний ряд кнопок помещается и при 514, и при 450 (кнопка 120 px по центру своей строки)', () => {
  for (const h of [514, 450]) {
    const row = lay.rowH(h)
    const bottom = row * 2 + Math.round((row - 120) / 2) + 120
    assert.ok(bottom <= h, 'не помещается при ' + h + ': ' + bottom)
  }
})

t('очередь по центру: центр группы всегда 198 (для 1..6 значков)', () => {
  for (let k = 1; k <= 6; k++) {
    const x0 = lay.queueX0(k, CX, SZ, STEP)
    const x1 = x0 + (k - 1) * STEP + SZ
    assert.equal((x0 + x1) / 2, CX, 'значков: ' + k)
  }
  assert.equal(lay.queueX0(6, CX, SZ, STEP), 8)    // шесть значков занимают ту же ширину, что сетка кнопок
  assert.equal(lay.queueX0(1, CX, SZ, STEP), 168)
})

t('блок по центру по высоте и не выше нуля', () => {
  assert.equal(lay.centerTop(514, 323), 96)
  assert.equal(lay.centerTop(450, 323), 64)
  assert.equal(lay.centerTop(300, 400), 0)
})

const D = { hide: 1, vib: 1, y0: 0, y1: 0, y2: 0 }
t('вид с телефона: по умолчанию полоска скрыта, вибрация включена, сдвигов нет', () => {
  assert.deepEqual(lay.cleanView({ h: 450, hide: 0 }), { ...D, h: 450, hide: 0 })
  assert.deepEqual(lay.cleanView({ h: 514, hide: 1 }), { ...D, h: 514 })
  assert.deepEqual(lay.cleanView(null), { ...D, h: lay.FULL_H })
  assert.deepEqual(lay.cleanView({ h: 7 }), { ...D, h: lay.FULL_H })
})

t('вибрация: 0 — выключена, 1 / не задано — включена', () => {
  assert.equal(lay.cleanView({ vib: 0 }).vib, 0)
  assert.equal(lay.cleanView({ vib: 1 }).vib, 1)
  assert.equal(lay.cleanView({}).vib, 1)
  assert.equal(lay.cleanView(null).vib, 1)
})

t('сдвиг строки: целое, в пределах ±250, мусор — 0', () => {
  assert.equal(lay.cleanOff(-30), -30)
  assert.equal(lay.cleanOff('15'), 15)
  assert.equal(lay.cleanOff(7.6), 8)
  assert.equal(lay.cleanOff(9999), lay.MAX_OFF)
  assert.equal(lay.cleanOff(-9999), -lay.MAX_OFF)
  assert.equal(lay.cleanOff(undefined), 0)
  assert.equal(lay.cleanOff('abc'), 0)
  assert.deepEqual(lay.cleanView({ y0: -20, y1: 10, y2: 400 }), { ...D, h: lay.FULL_H, y0: -20, y1: 10, y2: 250 })
})

t('положение строк при нулевом сдвиге — как в версии 11 (514: очередь 56, кнопки 197 и 368)', () => {
  assert.equal(lay.itemY(514, 0, 60, 0), 56)
  assert.equal(lay.itemY(514, 1, 120, 0), 171 + 26)
  assert.equal(lay.itemY(514, 2, 120, 0), 342 + 26)
  assert.equal(lay.itemY(450, 2, 120, 0), 300 + 15)
})

t('сдвиг: минус — выше, плюс — ниже, за край экрана не уходит', () => {
  assert.equal(lay.itemY(514, 1, 120, -20), 171 + 26 - 20)
  assert.equal(lay.itemY(514, 2, 120, 10), 342 + 26 + 10)
  assert.equal(lay.itemY(514, 0, 60, -250), 0)           // выше экрана не уйдёт
  assert.equal(lay.itemY(514, 2, 120, 250), 514 - 120)   // ниже экрана не уйдёт
})

t('три зоны: границы посередине зазоров между столбцами кнопок', () => {
  const e = lay.zoneEdges(8, 120, 10)
  assert.deepEqual(e, [133, 263])
  assert.equal(lay.zoneOf(0, e), 0)
  assert.equal(lay.zoneOf(132, e), 0)
  assert.equal(lay.zoneOf(133, e), 1)
  assert.equal(lay.zoneOf(198, e), 1)       // середина экрана — центр
  assert.equal(lay.zoneOf(262, e), 1)
  assert.equal(lay.zoneOf(263, e), 2)
  assert.equal(lay.zoneOf(431, e), 2)
})

t('очередь: до 6 значков — один ряд, 7–12 — два ряда поровну', () => {
  assert.deepEqual([1, 6, 7, 8, 11, 12].map((n) => lay.queueRows(n)), [[1], [6], [4, 3], [4, 4], [6, 5], [6, 6]])
  assert.equal(lay.queuePlaces(0, 198, 100).length, 0)
  for (let n = 1; n <= 12; n++) assert.equal(lay.queuePlaces(n, 198, 100).length, n)
})

t('очередь в два ряда: значки того же размера, что в одном ряду; верхний ряд стоит на том же месте; второй — ровно под ним', () => {
  for (const top of [0, 66, 100, 143]) {
    for (let n = 1; n <= 12; n++) {
      const pl = lay.queuePlaces(n, 198, top)
      for (const p of pl) assert.equal(p.s, lay.Q_SIZE)                // размер не уменьшается (60)
      assert.equal(pl[0].y, top)                                       // верхний ряд — у верха блока и при одном ряду, и при двух
    }
    const two = lay.queuePlaces(12, 198, top)
    assert.equal(two[6].y, top + lay.Q_SIZE + lay.Q_VGAP)              // второй ряд под первым
    assert.equal(two[11].y + two[11].s - top, lay.Q_BLOCK)             // два ряда занимают ровно блок
    assert.ok(two[0].y + two[0].s <= two[6].y)                         // ряды не налезают друг на друга
  }
})

t('очередь не выходит за свой блок по высоте и за экран по ширине; значки в ряду не налезают друг на друга', () => {
  for (let n = 1; n <= 12; n++) {
    const pl = lay.queuePlaces(n, 198, 100)
    for (const p of pl) {
      assert.ok(p.y >= 100 && p.y + p.s <= 100 + lay.Q_BLOCK, 'n=' + n + ' y=' + p.y)
      assert.ok(p.x >= 0 && p.x + p.s <= 432)
    }
    for (let j = 1; j < pl.length; j++) if (pl[j].y === pl[j - 1].y) assert.ok(pl[j].x >= pl[j - 1].x + pl[j - 1].s)
  }
})

t('значок очереди попадает в зону по своему центру: один — центр; шесть — по краям лево / право', () => {
  const e = lay.zoneEdges(8, 120, 10)
  const zoneOfIcon = (n, k) => { const p = lay.queuePlaces(n, 198, 100)[k]; return lay.zoneOf(p.x + p.s / 2, e) }
  assert.equal(zoneOfIcon(1, 0), 1)
  assert.equal(zoneOfIcon(6, 0), 0)
  assert.equal(zoneOfIcon(6, 5), 2)
  assert.equal(zoneOfIcon(12, 0), 0)
  assert.equal(zoneOfIcon(12, 11), 2)
  for (let n = 1; n <= 12; n++) for (let k = 0; k < n; k++) assert.ok([0, 1, 2].includes(zoneOfIcon(n, k)))
})

// ---- главный экран 1.23.0: очередь (два ряда по 60 px), два ряда кнопок; строки баланса нет ----
t('главный экран при 514: кнопки стоят там же, где в 1.22.0 (223 и 368), очередь — 66…190 (низ прежний, блок выше на 34 px)', () => {
  const r = lay.mainRows(514, 0, 0, 0)
  assert.equal(r.b1, 223)
  assert.equal(r.b2, 368)
  assert.equal(r.qTop, 66)
  assert.equal(r.qTop + lay.Q_BLOCK, 190)                                           // низ блока очереди — как был
  assert.equal(r.b2 + lay.BTN, lay.itemY(514, 2, lay.BTN, 0) + lay.BTN)             // низ второго ряда кнопок не сдвинулся (488)
  assert.equal(r.b1 - (r.qTop + lay.Q_BLOCK), 33)                                   // зазор очередь — первый ряд прежний
  assert.equal(r.b2 - (r.b1 + lay.BTN), 25)                                         // первый — второй ряд прежний
  assert.equal(lay.Q_BLOCK, 124)
})

t('главный экран: блоки идут сверху вниз без наложений (450, 514, 600); со сдвигами с телефона — всё равно в пределах экрана', () => {
  for (const h of [450, 514, 600]) {
    const r = lay.mainRows(h, 0, 0, 0)
    assert.ok(r.qTop >= 0, 'верх очереди, h=' + h)
    assert.ok(r.qTop + lay.Q_BLOCK <= r.b1, 'очередь и первый ряд, h=' + h)
    assert.ok(r.b1 + lay.BTN <= r.b2, 'ряды кнопок, h=' + h)
    assert.ok(r.b2 + lay.BTN <= h, 'низ экрана, h=' + h)
    for (const sh of [[-20, 10, 5], [30, -10, 0], [250, 250, 250], [-250, -250, -250]]) {
      const m = lay.mainRows(h, sh[0], sh[1], sh[2])
      assert.ok(m.qTop >= 0 && m.qTop + lay.Q_BLOCK <= h, 'очередь в экране, h=' + h + ' ' + sh)
      assert.ok(m.b1 >= 0 && m.b1 + lay.BTN <= h && m.b2 >= 0 && m.b2 + lay.BTN <= h, 'кнопки в экране, h=' + h + ' ' + sh)
    }
  }
})

t('главный экран: на низком экране (400) зазоры сжимаются, но не меньше MIN_GAP, а размер кнопок остаётся', () => {
  const r = lay.mainRows(400, 0, 0, 0)
  assert.ok(r.qTop >= 0)
  assert.ok(r.b1 - (r.qTop + lay.Q_BLOCK) >= lay.MIN_GAP)
  assert.ok(r.b2 - (r.b1 + lay.BTN) >= lay.MIN_GAP)
  assert.equal(r.b2 + lay.BTN, lay.itemY(400, 2, lay.BTN, 0) + lay.BTN)       // низ не сдвинулся
})

t('сдвиги с телефона: y0 двигает очередь, y1 / y2 — свой ряд кнопок', () => {
  const z = lay.mainRows(514, 0, 0, 0)
  const m = lay.mainRows(514, -20, 10, 5)
  assert.equal(m.qTop, z.qTop - 20)
  assert.equal(m.b1, z.b1 + 10)
  assert.equal(m.b2, z.b2 + 5)
})

t('область нажатия очереди: от верха экрана до середины зазора до первого ряда; очередь целиком внутри, на кнопки не залезает (полоски над очередью нет)', () => {
  for (const h of [450, 514, 600]) {
    const r = lay.mainRows(h, 0, 0, 0)
    assert.equal(r.topArea, undefined)
    assert.equal(r.qArea.y, 0)
    assert.ok(r.qArea.y <= r.qTop && r.qArea.y + r.qArea.h >= r.qTop + lay.Q_BLOCK)   // очередь целиком в своей области
    assert.ok(r.qArea.y + r.qArea.h <= r.b1)                                       // область очереди не залезает на кнопки
  }
  const r = lay.mainRows(514, 0, 0, 0)
  assert.deepEqual(r.qArea, { y: 0, h: 207 })
})

t('розовый экран: граница «верхней части» (зелёная пауза) — между низом очереди и верхом цифр', () => {
  const r = lay.mainRows(514, 0, 0, 0)
  const s = lay.ovSplit(514, r.qTop, 40)
  assert.equal(s, 204)
  assert.ok(s > r.qTop + lay.Q_BLOCK && s < 257 - 40)
})

t('экран настройки: 🌴 слева, 🩸 справа, значения над ними; кнопки 4 + 4 в два ряда по центру; всё в пределах экрана и не налезает друг на друга', () => {
  for (const h of [514, 450]) {
    const R = lay.setRows(h, CX)
    assert.equal(R.num.length, 8)
    assert.equal(R.emoX[0] < R.emoX[1], true)                    // 🌴 левее 🩸
    assert.equal(R.valY + R.valH <= R.hiY, true)                  // значения над эмодзи
    assert.equal(R.emoY + R.emoS <= R.num[0].y, true)             // эмодзи над кнопками
    assert.equal(R.valY >= 41, true)
    const last = R.num[7]
    assert.equal(last.y + last.h <= 488, true, 'низ ' + (last.y + last.h) + ' при ' + h)
    // два ряда: 4 + 4, второй ряд ниже первого
    assert.equal(R.num[0].y, R.num[3].y)
    assert.equal(R.num[4].y, R.num[7].y)
    assert.equal(R.num[4].y >= R.num[0].y + lay.SET_BTN, true)
    // каждый ряд стоит по центру cx
    const mid = (a, b) => (R.num[a].x + R.num[b].x + lay.SET_BTN) / 2
    assert.equal(Math.abs(mid(0, 3) - CX) <= 1, true)
    assert.equal(Math.abs(mid(4, 7) - CX) <= 1, true)
    // внутри экрана по ширине, кнопки одного ряда не пересекаются
    for (let k = 0; k < 8; k++) assert.equal(R.num[k].x >= 0 && R.num[k].x + R.num[k].w <= 432, true)
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7]]) assert.equal(R.num[a].x + R.num[a].w <= R.num[b].x, true)
  }
})

t('экран «как часто отдыхать»: четыре строки друг под другом, под ними два переключателя рядом; всё по центру, в пределах экрана, не налезает друг на друга', () => {
  for (const h of [514, 450]) {
    const R = lay.restRows(h, CX)
    assert.equal(R.opt.length, 4)
    assert.equal(R.tog.length, 2)
    assert.equal(R.opt[0].y >= 41, true)
    for (let k = 0; k < 4; k++) {
      assert.equal(Math.abs(R.opt[k].x + R.opt[k].w / 2 - CX) <= 1, true)               // по центру
      if (k > 0) assert.equal(R.opt[k].y >= R.opt[k - 1].y + R.opt[k - 1].h, true)      // друг под другом
      assert.equal(R.ico[k].x >= R.lab[k].x + R.lab[k].w, true)                           // значок правее подписи
      assert.equal(R.ico[k].x + R.ico[k].s <= R.opt[k].x + R.opt[k].w, true)             // и внутри строки
      assert.equal(R.ico[k].y >= R.opt[k].y && R.ico[k].y + R.ico[k].s <= R.opt[k].y + R.opt[k].h, true)
    }
    assert.equal(R.tog[0].y >= R.opt[3].y + R.opt[3].h, true)                            // переключатели под строками
    assert.equal(R.tog[0].y, R.tog[1].y)
    assert.equal(R.tog[0].x + R.tog[0].w <= R.tog[1].x, true)                            // рядом, не пересекаются
    assert.equal(R.tog[0].x, R.opt[0].x)
    assert.equal(R.tog[1].x + R.tog[1].w, R.opt[0].x + R.opt[0].w)
    assert.equal(R.tog[0].y + R.tog[0].h <= 488, true, 'низ ' + (R.tog[0].y + R.tog[0].h) + ' при ' + h)
  }
})

console.log('\nВсе проверки раскладки пройдены: ' + n)
