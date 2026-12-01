// Прогон настоящего page/index.js на заглушках API часов: главный экран (🧬 💀 🩸 / 🏠 🤖 📖, очередь одного размера в один-два ряда; у очереди только долгие нажатия:
// слева — ввод, по центру — автостарт, справа — удаление), вызов очереди из ячейки долгим нажатием, розовый экран занятия, пауза 🩸, зелёная пятиминутная пауза.
// Длительность занятия всегда полчаса; настройки длительности, тестового режима и журнала нет.
// Запуск: node --import ./tests/register.mjs tests/page.test.mjs   (из папки приложения)
import assert from 'node:assert'

let n = 0
async function t(name, f) { await f(); n++; console.log('ok  ' + name) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const alive = () => globalThis.__W.filter((w) => w.alive)
const shown = () => alive().filter((w) => w.visible)
const buttons = () => shown().filter((w) => w.type === 'BUTTON')
const texts = () => shown().filter((w) => w.type === 'TEXT').map((w) => w.props.text)
const imgs = () => shown().filter((w) => w.type === 'IMG').map((w) => w.props.src)
// время страницы можно «перематывать»: Date.now() сдвигается на skew (иначе пять минут не дождаться)
let skew = 0
const realNow = Date.now
Date.now = () => realNow() + skew
const press = (w) => w.props.click_func()
const hold = (w) => w.props.longpress_func()
const byImg = (src) => buttons().find((w) => w.props.normal_src === src)
// полоски над очередью (чёрная кнопка на всю ширину, невысокая) больше нет: проверяем, что такой кнопки на экране не появилось
const topBtn = () => buttons().find((w) => w.props.w === 432 && w.props.h < 200 && w.props.text === '' && w.props.normal_color === 0)
// три зоны очереди (чёрные кнопки без картинки, не 120 и не 432 шириной), слева направо
const zoneBtn = (c) => buttons().filter((w) => w.props.normal_color === 0 && w.props.text === '' && w.props.w < 432 && w.props.w !== 120 && !w.props.normal_src).sort((a, b) => a.props.x - b.props.x)[c]
// значки очереди на экране: номера эмодзи в порядке чтения (сверху вниз, слева направо); 6 — значок 🔄
const queueBtns = () => buttons().filter((w) => /^q\d\.png$/.test(String(w.props.normal_src))).sort((a, b) => a.props.y - b.props.y || a.props.x - b.props.x)
const queueNow = () => queueBtns().map((w) => +String(w.props.normal_src)[1])
const PINK = 0xffbfe1
const GREEN = 0x3bf76d
const runBtn = () => buttons().find((w) => w.props.normal_color === PINK && w.props.w === 396)      // розовый экран с цифрами: идёт занятие
const pinkTop = () => buttons().find((w) => w.props.normal_color === PINK && w.props.w === 432)    // верхняя часть розового экрана (зелёная пауза)
const greenBtn = () => buttons().find((w) => w.props.normal_color === GREEN && w.props.w === 396)  // зелёный экран с цифрами

const phone = { online: true, got: [] }
globalThis.__REQ = (p) => {
  phone.got.push(p)
  if (!phone.online) return Promise.reject(new Error('offline'))
  if (p.t === 'sync') return Promise.resolve({ ok: true, reply: { t: 'sync', f: { b: 0, p: {} }, g: { n: 0, h: 0 } } })
  return Promise.resolve({ ok: true, reply: { t: 'ack', id: p.id, f: { b: 0, p: {} }, g: { n: 0, h: 0 } } })
}
globalThis.Page = (o) => { globalThis.__PAGE = o }
await import('../page/index.js')
const page = globalThis.__PAGE
const sent = (type) => phone.got.filter((p) => p.t === type)

await t('запуск: главный экран построен, магазина, баланса 🌸 и серого экрана нет; розового и зелёного экранов на весь экран нет', async () => {
  page.onInit()
  page.build()
  await sleep(20)
  assert.equal(globalThis.__STATUSBAR, false)
  for (let i = 0; i < 6; i++) assert.equal(byImg('i' + i + '.png') !== undefined, true)   // шесть кнопок на месте
  const all = alive().map((w) => String(w.props.normal_src || w.props.src))
  assert.equal(all.some((s) => /^(sh\d|fl|fs|m\d)\.png$/.test(s)), false)                 // картинок магазина, цветочков и маленьких значков очереди нет
  assert.equal(shown().filter((w) => w.type === 'BUTTON' && [PINK, GREEN, 0x8c8c8c].includes(w.props.normal_color)).length, 0)
  assert.equal(shown().filter((w) => w.type === 'TEXT' && w.props.text !== '').length, 0)   // на главном экране нет ни баланса, ни цифр
})

await t('кнопки: 🧬 💀 🩸 / 🏠 🤖 📖 стоят там же, где стояли (первый ряд 192, второй 337 на странице со сдвигом экрана), размер 120', async () => {
  const y0 = byImg('i0.png').props.y
  assert.equal(byImg('i3.png').props.y - y0, 145)                 // кнопка 120 + зазор 25, как раньше
  assert.equal(byImg('i1.png').props.y, y0)
  assert.equal(byImg('i2.png').props.y, y0)
  assert.equal(byImg('i4.png').props.y, byImg('i3.png').props.y)
  assert.equal(byImg('i5.png').props.y, byImg('i3.png').props.y)
  assert.equal(byImg('i3.png').props.x, 8)                        // 🏠 — слева во втором ряду
  assert.equal(byImg('i4.png').props.x, 138)                      // 🤖 — по центру
  assert.equal(byImg('i5.png').props.x, 268)                      // 📖 — справа
  assert.equal(byImg('i0.png').props.w, 120)
  assert.equal(byImg('i6.png'), undefined)                        // 🧭 и прочих лишних кнопок нет
  assert.equal(topBtn(), undefined)                               // полоски над очередью («автостарт» коротким нажатием) больше нет
  const z = zoneBtn(1)
  assert.equal(z.props.y + z.props.h <= y0, true)                 // зоны очереди целиком над кнопками занятий
  assert.equal(z.props.y <= -31, true)                            // и начинаются от самого верха экрана (место бывшей полоски стало частью очереди)
})

await t('пустая очередь: долгое нажатие по центру ничего не запускает; долгое нажатие на кнопки при пустых ячейках ничего не делает; ни экрана настройки, ни журнала', async () => {
  hold(zoneBtn(1))
  await sleep(10)
  assert.equal(runBtn(), undefined)
  assert.equal(texts().some((x) => /мин/.test(x)), false)
  for (let i = 0; i < 6; i++) hold(byImg('i' + i + '.png'))
  await sleep(10)
  assert.equal(queueNow().length, 0)
  assert.equal(runBtn(), undefined)
})

await sleep(2100)

await t('ввод очереди (долгое нажатие слева): кнопки вводят по одному эмодзи, долгое нажатие на кнопку сохраняет шесть в её ячейку, долгое справа сбрасывает введённое', async () => {
  hold(zoneBtn(0))
  await sleep(10)
  for (const k of [0, 1, 2, 3, 4, 5]) press(byImg('i' + k + '.png'))
  await sleep(10)
  assert.deepEqual(queueNow(), [0, 1, 2, 3, 4, 5])               // введённое видно на экране
  hold(byImg('i0.png'))                                          // ячейка кнопки 🧬
  await sleep(10)
  hold(zoneBtn(2))                                               // сбросить введённое
  await sleep(10)
  assert.deepEqual(queueNow(), [])
  for (const k of [5, 4, 3, 2, 1]) press(byImg('i' + k + '.png'))
  press(zoneBtn(1))                                              // центр во время ввода ничего не добавляет (🏠 вводится своей кнопкой; слева короткое нажатие — 🌴, справа — ❔, см. ниже)
  press(zoneBtn(2))                                              // сразу после долгого справа (сброс) короткое нажатие в этой зоне 2 секунды игнорируется
  await sleep(10)
  assert.deepEqual(queueNow(), [5, 4, 3, 2, 1])
  press(byImg('i3.png'))                                         // 🏠
  await sleep(10)
  assert.deepEqual(queueNow(), [5, 4, 3, 2, 1, 3])
  hold(byImg('i1.png'))                                          // ячейка кнопки 💀
  await sleep(10)
  hold(zoneBtn(0))                                               // выход: введённая очередь становится текущей
  await sleep(10)
  assert.deepEqual(queueNow(), [5, 4, 3, 2, 1, 3])
})

await t('долгое нажатие на кнопку вызывает очередь её ячейки: ровно шесть в очереди — добавляются ещё шесть из любой ячейки (12); уже 12 — замена шестью нажатой ячейки', async () => {
  const A = [0, 1, 2, 3, 4, 5]
  const B = [5, 4, 3, 2, 1, 3]
  hold(byImg('i1.png'))                                          // в очереди ровно B (ячейка 💀) — добавляется ещё B
  await sleep(10)
  assert.deepEqual(queueNow(), B.concat(B))
  hold(byImg('i1.png'))                                          // уже 12: очередь заменяется шестью нажатой ячейки
  await sleep(10)
  assert.deepEqual(queueNow(), B)
  hold(byImg('i0.png'))                                          // в очереди шесть (B), другая ячейка (A) — добавляется: 12 из двух разных
  await sleep(10)
  assert.deepEqual(queueNow(), B.concat(A))
  hold(byImg('i0.png'))                                          // уже 12 — замена шестью из A
  await sleep(10)
  assert.deepEqual(queueNow(), A)
  hold(byImg('i0.png'))
  await sleep(10)
  assert.deepEqual(queueNow(), A.concat(A))
  hold(byImg('i2.png'))                                          // пустая ячейка — очередь не меняется
  await sleep(10)
  assert.deepEqual(queueNow(), A.concat(A))
  hold(byImg('i1.png'))                                          // 12 — замена шестью из B
  await sleep(10)
  assert.deepEqual(queueNow(), B)
})

await t('отпускание пальца после долгого нажатия на кнопку не запускает её таймер', async () => {
  hold(byImg('i0.png'))
  press(byImg('i0.png'))                                         // «отпускание» сразу после долгого нажатия на той же кнопке
  await sleep(10)
  assert.equal(runBtn(), undefined)
})

await t('автостарт — долгое нажатие по центру очереди; отпускание пальца не ставит паузу; идёт розовый экран: нажатие — пауза 🩸 и возврат, долгое нажатие — остановка и выключение автостарта', async () => {
  await sleep(2100)
  hold(byImg('i1.png'))                                          // очередь = B, снова по ячейке 💀
  await sleep(10)
  const q = queueNow()
  assert.equal(q.length >= 6, true)
  hold(zoneBtn(1))
  await sleep(30)
  assert.equal(runBtn() !== undefined, true)                     // занятие из начала очереди пошло
  assert.equal(runBtn().props.text, '30:00')                     // полчаса, цифры мм:сс
  press(runBtn())                                                // «отпускание пальца» сразу после долгого нажатия — пауза 🩸 не включается
  await sleep(30)
  assert.equal(imgs().includes('o2.png'), false)
  assert.deepEqual(queueNow().length > 0, true)                  // над цифрами остаток очереди
  assert.equal(imgs().includes('o' + q[0] + '.png'), true)       // под цифрами эмодзи идущего занятия
  await sleep(900)
  const before = queueNow()
  press(runBtn())                                                // нажатие: временная пауза 🩸, очередь та же
  await sleep(30)
  assert.equal(imgs().includes('o2.png'), true)
  assert.deepEqual(queueNow(), before)
  press(runBtn())                                                // повторное нажатие: возврат
  await sleep(30)
  assert.equal(imgs().includes('o' + q[0] + '.png'), true)
  hold(runBtn())                                                 // стоп занятия — долгое нажатие
  await sleep(30)
  assert.equal(runBtn(), undefined)
})

await t('очередь: короткое нажатие справа вне ввода молчит; долгое справа — удалить очередь', async () => {
  await sleep(900)
  const q0 = queueNow()
  assert.equal(q0.length > 0, true)
  press(zoneBtn(2))                                              // справа вне ввода — ничего (❔ добавляется только во время ввода; слева — экран «как часто отдыхать», его проверяет отдельный тест)
  await sleep(30)
  assert.equal(runBtn(), undefined)                              // ничего не запустилось
  assert.deepEqual(queueNow(), q0)                               // очередь не изменилась
  assert.equal(buttons().filter((w) => w.props.text_size === 18).length, 0)   // журнала нет
  assert.equal(texts().some((x) => /мин/.test(x)), false)        // экрана настройки нет
  assert.equal(zoneBtn(0) !== undefined, true)                   // всё ещё главный экран
  hold(zoneBtn(2))                                               // долгое справа — удалить очередь (после остановки занятия автостарт выключен, иначе очередь не удалилась бы)
  await sleep(10)
  assert.deepEqual(queueNow(), [])
})

await t('очередь, центр: долгое — автостарт (пустая очередь и ввод очереди — ничего); остановка оставляет очередь', async () => {
  hold(zoneBtn(1))                                               // очередь пуста
  await sleep(30)
  assert.equal(runBtn(), undefined)
  await sleep(900)
  hold(zoneBtn(0))                                               // ввод: 🧬 🩸
  press(byImg('i0.png'))
  press(byImg('i2.png'))
  hold(zoneBtn(1))                                               // во время ввода центр молчит
  await sleep(30)
  assert.equal(runBtn(), undefined)
  assert.deepEqual(queueNow(), [0, 2])
  hold(zoneBtn(0))                                               // выход из ввода
  await sleep(10)
  hold(zoneBtn(1))
  await sleep(30)
  assert.equal(runBtn() !== undefined, true)
  assert.equal(imgs().includes('o0.png'), true)                  // пошло первое из очереди: 🧬
  assert.deepEqual(queueNow(), [0, 2])
  hold(runBtn())                                                 // остановка совсем
  await sleep(30)
  assert.equal(runBtn(), undefined)
  assert.deepEqual(queueNow(), [0, 2])                           // очередь осталась
  hold(zoneBtn(2))
  await sleep(10)
  assert.deepEqual(queueNow(), [])
})

await t('длительность занятия — полчаса: цифры 30:00; настройки и тестового режима нет', async () => {
  await sleep(900)
  press(byImg('i2.png'))
  await sleep(30)
  const r = runBtn()
  assert.equal(r !== undefined && (r.props.text === '30:00' || r.props.text === '29:59'), true)
  hold(r)
  await sleep(30)
  assert.equal(runBtn(), undefined)
})

await t('идёт 🩸 (обычный запуск): нажатие на цифры розового экрана ничего не делает; цифры мм:сс, внизу 🩸, вверху 🔄🩸', async () => {
  await sleep(900)
  press(byImg('i2.png'))                                         // занятие 🩸 идёт
  await sleep(30)
  assert.equal(runBtn() !== undefined, true)
  assert.equal(zoneBtn(0), undefined)                            // главный экран закрыт розовым
  assert.deepEqual(queueNow(), [6, 2])                           // 🔄🩸 над цифрами
  assert.equal(imgs().includes('o2.png'), true)                  // 🩸 под цифрами
  assert.equal(runBtn().props.color, 0xffffff)                   // цифры белые
  press(runBtn())                                                // 🩸 уже идёт — ничего не происходит
  await sleep(30)
  assert.equal(runBtn() !== undefined, true)
  assert.equal(imgs().includes('o2.png'), true)
  hold(runBtn())
  await sleep(30)
  assert.equal(runBtn(), undefined)
})

await t('🏠 — обычное занятие: кнопка запускает розовый экран с 🏠 (🔄🏠 сверху, o3 снизу); нажатие на цифры — пауза 🩸 и возврат; серого экрана нет', async () => {
  await sleep(900)
  press(byImg('i3.png'))
  await sleep(30)
  assert.equal(runBtn() !== undefined, true)
  assert.equal(buttons().some((w) => w.props.normal_color === 0x8c8c8c), false)
  assert.deepEqual(queueNow(), [6, 3])
  assert.equal(imgs().includes('o3.png'), true)
  press(runBtn())                                                // пауза 🩸
  await sleep(30)
  assert.deepEqual(queueNow(), [6, 2])
  assert.equal(imgs().includes('o2.png'), true)
  press(runBtn())                                                // возврат к 🏠
  await sleep(30)
  assert.deepEqual(queueNow(), [6, 3])
  hold(runBtn())
  await sleep(30)
  assert.equal(runBtn(), undefined)
})

await t('зелёная пауза: нажатие на верхнюю часть (над цифрами) — весь экран зелёный, белые цифры 05:00, без значков; нажатие на зелёный — назад к занятию', async () => {
  await sleep(900)
  press(byImg('i4.png'))                                         // 🤖
  await sleep(30)
  assert.equal(runBtn() !== undefined, true)
  assert.equal(pinkTop() !== undefined, true)                    // верхняя часть розового экрана есть
  assert.equal(pinkTop().props.h < 257, true)                    // и заканчивается выше цифр
  press(pinkTop())
  await sleep(30)
  assert.equal(runBtn(), undefined)
  assert.equal(pinkTop(), undefined)
  const g = greenBtn()
  assert.equal(g !== undefined, true)
  assert.equal(g.props.color, 0xffffff)                          // цифры белые
  assert.equal(g.props.text === '05:00' || g.props.text === '04:59', true)
  assert.equal(queueNow().length, 0)                             // значков очереди нет
  assert.equal(imgs().some((s) => /^o\d\.png$/.test(s)), false)   // и эмодзи под цифрами нет
  press(g)                                                       // вернуться раньше срока
  await sleep(30)
  assert.equal(greenBtn(), undefined)
  assert.equal(runBtn() !== undefined, true)
  assert.deepEqual(queueNow(), [6, 4])                           // 🔄🤖
  hold(runBtn())
  await sleep(30)
  assert.equal(runBtn(), undefined)
})

await t('зелёная пауза: значок очереди на розовом экране — тоже верхняя часть; пять минут прошли — вибрация-возврат: розовый экран сам, занятие с того же места; на телефон за паузу ничего не уходит', async () => {
  await sleep(900)
  const before = phone.got.length
  press(byImg('i5.png'))                                         // 📖
  await sleep(30)
  const icon = queueBtns()[0]                                    // значок 🔄 над цифрами
  press(icon)
  await sleep(30)
  assert.equal(greenBtn() !== undefined, true)
  skew += 5 * 60 * 1000 + 1500                                   // пять минут прошли
  await sleep(1300)
  assert.equal(greenBtn(), undefined)
  assert.equal(runBtn() !== undefined, true)                     // розовый экран вернулся сам
  assert.deepEqual(queueNow(), [6, 5])
  assert.equal(phone.got.slice(before).some((p) => p.t === 'blood' || p.t === 'done' || p.t === 'mlog'), false)   // пауза ничего не отправила
  hold(runBtn())                                                 // долгое нажатие — остановка
  await sleep(30)
  assert.equal(runBtn(), undefined)
})

await t('зелёная пауза: долгое нажатие на зелёный экран — остановка совсем, главный экран; верх розового при паузе 🩸 зелёную не включает', async () => {
  await sleep(900)
  press(byImg('i4.png'))
  await sleep(30)
  press(runBtn())                                                // пауза 🩸
  await sleep(30)
  press(pinkTop())                                               // зелёную поверх паузы 🩸 не включить
  await sleep(30)
  assert.equal(greenBtn(), undefined)
  press(runBtn())                                                // возврат
  await sleep(30)
  press(pinkTop())
  await sleep(30)
  hold(greenBtn())
  await sleep(30)
  assert.equal(greenBtn(), undefined)
  assert.equal(runBtn(), undefined)
  assert.equal(zoneBtn(0) !== undefined, true)                   // главный экран
})

await t('очередь: один ряд и два ряда одного размера 60; верхний ряд стоит на одном месте, второй — под ним; 12 значков помещаются', async () => {
  await sleep(900)
  hold(zoneBtn(0))                                               // ввод очереди
  await sleep(10)
  for (let k = 0; k < 3; k++) press(byImg('i' + k + '.png'))
  await sleep(10)
  const one = queueBtns()
  assert.equal(one.length, 3)
  const y1 = one[0].props.y
  assert.equal(one.every((w) => w.props.w === 60 && w.props.h === 60 && w.props.y === y1), true)
  for (let k = 0; k < 9; k++) press(byImg('i' + (k % 6) + '.png'))
  await sleep(10)
  const two = queueBtns()
  assert.equal(two.length, 12)
  assert.equal(two.every((w) => w.props.w === 60 && w.props.h === 60), true)   // размер не уменьшился
  assert.equal(two[0].props.y, y1)                                              // верхний ряд — на том же месте
  assert.equal(two[6].props.y, y1 + 64)                                         // второй — ровно под ним (60 + 4)
  assert.equal(two[0].props.y < byImg('i0.png').props.y - 120, true)            // очередь заметно выше кнопок (место баланса занято очередью)
  hold(zoneBtn(0))                                                              // выход из ввода
  await sleep(10)
  hold(zoneBtn(2))                                                              // удалить очередь
  await sleep(10)
  assert.deepEqual(queueNow(), [])
})

await t('ввод очереди: короткие нажатия слева и по центру молчат (🌴 в очередь больше не добавляется); значков 🌴 нет', async () => {
  await sleep(2100)
  hold(zoneBtn(0))                                               // ввод
  await sleep(2100)                                              // отпускание пальца после долгого — не нажатие
  press(zoneBtn(0))
  press(byImg('i2.png'))
  press(zoneBtn(0))
  press(byImg('i0.png'))
  press(zoneBtn(1))
  press(byImg('i1.png'))
  await sleep(20)
  assert.deepEqual(queueNow(), [2, 0, 1])                        // 🩸 🧬 💀: слева и по центру ничего не добавилось
  assert.equal(buttons().some((w) => w.props.text === 'Выкл.'), false)   // экран отдыха во время ввода не открылся
  hold(zoneBtn(0))                                               // выход: очередь становится текущей
  await sleep(20)
  assert.deepEqual(queueNow(), [2, 0, 1])
})

const restOpts = () => buttons().filter((w) => w.props.w === 300 && w.props.h === 68).sort((a, b) => a.props.y - b.props.y)
const restTog = (name) => buttons().find((w) => w.props.h === 68 && w.props.text === name)
const restSel = () => restOpts().map((w) => w.props.normal_color === GREEN)   // какая из четырёх строк выбрана
const togOn = (name) => restTog(name).props.normal_color === GREEN

await t('как часто отдыхать: обычное нажатие слева открывает экран Выкл. / 1 > 🌴 / 2 > 🌴 / 3 > 🌴 и кнопки Очереди, Моно; по умолчанию выкл., в очередях включено, в моно выключено; выбор сразу сохраняется; долгое нажатие закрывает', async () => {
  await sleep(2100)
  press(zoneBtn(0))
  await sleep(30)
  assert.equal(zoneBtn(0), undefined)                            // главный экран спрятан
  assert.equal(byImg('i0.png'), undefined)
  const opts = restOpts()
  assert.equal(opts.length, 4)
  assert.equal(opts[0].props.text, 'Выкл.')
  assert.deepEqual(buttons().filter((w) => /^\d >$/.test(w.props.text)).sort((a, b) => a.props.y - b.props.y).map((w) => w.props.text), ['1 >', '2 >', '3 >'])
  assert.equal(imgs().filter((x) => x === 'r7.png').length, 3)   // три значка 🌴 в строках
  assert.equal(opts[0].props.y < opts[1].props.y && opts[2].props.y < opts[3].props.y, true)   // друг под другом
  assert.equal(restTog('Очереди').props.y > opts[3].props.y, true)                             // переключатели под строками
  assert.equal(restTog('Очереди').props.x < restTog('Моно').props.x, true)
  assert.deepEqual(restSel(), [true, false, false, false])       // по умолчанию — выкл.
  assert.equal(togOn('Очереди'), true)                           // в очередях включено
  assert.equal(togOn('Моно'), false)                             // в моно выключено
  press(restOpts()[1])                                           // 1 > 🌴
  await sleep(20)
  assert.deepEqual(restSel(), [false, true, false, false])
  press(restOpts()[3])                                           // 3 > 🌴
  await sleep(20)
  assert.deepEqual(restSel(), [false, false, false, true])
  press(restOpts()[2])                                           // 2 > 🌴
  await sleep(20)
  assert.deepEqual(restSel(), [false, false, true, false])
  press(restTog('Моно'))
  press(restTog('Очереди'))
  await sleep(20)
  assert.equal(togOn('Моно'), true)
  assert.equal(togOn('Очереди'), false)
  press(restTog('Очереди'))
  press(restTog('Моно'))
  press(restOpts()[1])                                           // оставляем 1 > 🌴, в очередях включено, в моно выключено
  await sleep(20)
  assert.deepEqual(restSel(), [false, true, false, false])
  assert.equal(togOn('Очереди'), true)
  assert.equal(togOn('Моно'), false)
  hold(restOpts()[0])                                            // долгое нажатие закрывает
  await sleep(30)
  assert.equal(zoneBtn(0) !== undefined, true)
  assert.equal(restOpts().length, 0)
  await sleep(900)
  press(zoneBtn(0))                                              // выбор сохранился
  await sleep(30)
  assert.deepEqual(restSel(), [false, true, false, false])
  hold(restOpts()[1])
  await sleep(30)
  assert.equal(zoneBtn(0) !== undefined, true)
})

await t('отдых после каждого занятия: зелёный экран 05:00, над цифрами очередь без выполненного, над очередью значок ⏸, под цифрами 🌴 (нажатие его не прерывает); потом следующее; после последнего занятия отдыха нет; телефону об отдыхе ничего не уходит', async () => {
  await sleep(2100)
  const before = phone.got.length
  hold(zoneBtn(1))                                               // автостарт: 🩸 🧬 💀 (отдых после каждого занятия)
  await sleep(40)
  assert.equal(runBtn() !== undefined, true)                     // сначала занятие
  assert.equal(imgs().includes('p36.png'), false)                // ⏸ на розовом экране нет
  assert.deepEqual(queueNow(), [2, 0, 1])
  skew += 30 * 60 * 1000 + 1500                                  // 🩸 прошла
  await sleep(1300)
  const g = greenBtn()
  assert.equal(g !== undefined, true)
  assert.equal(/^(05:00|04:5\d)$/.test(g.props.text), true)      // отдых 5 минут (идёт уже секунду-другую: время страницы перемотано)
  assert.deepEqual(imgs().filter((x) => /^o\d/.test(String(x))), ['o7.png'])   // под цифрами — 🌴, занятия нет
  assert.equal(imgs().includes('p36.png'), true)                 // над очередью — ⏸
  const pz = alive().find((w) => w.type === 'IMG' && w.visible && w.props.src === 'p36.png')
  const qTopY = Math.min(...queueBtns().map((w) => w.props.y))
  assert.equal(pz.props.y + pz.props.h <= qTopY, true)           // ⏸ целиком выше первого ряда очереди
  const qs = queueBtns()
  const qMid = (Math.min(...qs.map((w) => w.props.x)) + Math.max(...qs.map((w) => w.props.x + w.props.w))) / 2
  assert.equal(Math.abs(pz.props.x + pz.props.w / 2 - qMid) <= 1, true)   // по центру, на одной вертикали с рядом очереди
  assert.deepEqual(queueNow(), [0, 1])                           // очередь без ⏸ внутри: 🧬 💀
  assert.equal(pinkTop(), undefined)
  await sleep(900)
  press(g)                                                       // зелёный отдых нажатием не прерывается
  await sleep(30)
  assert.equal(greenBtn() !== undefined, true)
  skew += 5 * 60 * 1000 + 1500                                   // отдых прошёл
  await sleep(1300)
  assert.equal(greenBtn(), undefined)
  assert.equal(runBtn() !== undefined, true)                     // пошла 🧬
  assert.equal(imgs().includes('o0.png'), true)
  assert.equal(imgs().includes('p36.png'), false)
  assert.deepEqual(queueNow(), [0, 1])
  skew += 30 * 60 * 1000 + 1500                                  // 🧬 прошла
  await sleep(1300)
  assert.equal(greenBtn() !== undefined, true)                   // после занятия — отдых
  assert.deepEqual(queueNow(), [1])
  skew += 5 * 60 * 1000 + 1500
  await sleep(1300)
  assert.equal(runBtn() !== undefined, true)                     // пошла 💀 — последняя
  skew += 30 * 60 * 1000 + 1500
  await sleep(1300)
  await sleep(150)
  assert.equal(greenBtn(), undefined)                            // после последней отдыха нет
  assert.equal(runBtn(), undefined)
  assert.equal(zoneBtn(0) !== undefined, true)                   // главный экран, очередь кончилась
  assert.deepEqual(queueNow(), [])
  const got = phone.got.slice(before)
  const ql = got.find((p) => p.t === 'qlog')
  assert.equal(ql !== undefined && ql.q === '🩸🧬💀' && ql.m === '111', true)
  assert.equal(JSON.stringify(got).includes('🌴'), false)        // отдых телефону не уходит
})

await t('отдых в моно: «Моно» включено — после каждого занятия, запущенного кнопкой, зелёный экран с ⏸ над 🔄 и эмодзи и 🌴 под цифрами, потом занятие продолжается; долгое нажатие — остановка', async () => {
  await sleep(2100)
  press(zoneBtn(0))                                              // как часто отдыхать
  await sleep(30)
  press(restTog('Моно'))                                         // в моно тоже
  await sleep(20)
  hold(restOpts()[0])
  await sleep(2100)
  press(byImg('i0.png'))                                         // 🧬 нажатием — моно
  await sleep(40)
  assert.equal(runBtn() !== undefined, true)
  skew += 30 * 60 * 1000 + 1500
  await sleep(1300)
  assert.equal(greenBtn() !== undefined, true)                   // после промежутка — отдых
  assert.equal(imgs().includes('p36.png'), true)
  assert.equal(imgs().includes('o7.png'), true)
  assert.deepEqual(queueNow(), [6, 0])                           // 🔄 🧬, как на розовом экране
  skew += 5 * 60 * 1000 + 1500
  await sleep(1300)
  assert.equal(greenBtn(), undefined)
  assert.equal(runBtn() !== undefined, true)                     // 🧬 продолжается
  assert.equal(imgs().includes('o0.png'), true)
  hold(runBtn())
  await sleep(40)
  assert.equal(runBtn(), undefined)
  await sleep(2100)
  press(zoneBtn(0))                                              // возвращаем: выкл., «Моно» выключено
  await sleep(30)
  press(restTog('Моно'))
  press(restOpts()[0])
  await sleep(20)
  assert.deepEqual(restSel(), [true, false, false, false])
  assert.equal(togOn('Моно'), false)
  hold(restOpts()[0])
  await sleep(30)
  assert.equal(zoneBtn(0) !== undefined, true)
})

await t('❔: короткое нажатие справа во время ввода добавляет ❔ (значок q7); вне ввода молчит; автостарт 🏠 ❔ 📖 ❔: ❔ меняется на занятие только когда до неё дошла очередь, не равное соседям; телефону о ❔ ничего не уходит', async () => {
  const core = await import('../shared/core.js')
  const rolls = [0.5, 0.999]                                       // первая ❔ — середина из 🧬 💀 🩸 (💀), вторая — последняя из них (🩸)
  core.setRandom(() => rolls.shift())
  await sleep(2100)
  hold(zoneBtn(0))                                               // ввод
  await sleep(2100)
  press(byImg('i3.png'))                                         // 🏠
  press(zoneBtn(2))                                              // ❔
  press(byImg('i5.png'))                                         // 📖
  press(zoneBtn(2))                                              // ❔
  press(zoneBtn(1))                                              // по центру по-прежнему молчит
  await sleep(20)
  assert.deepEqual(queueNow(), [3, 7, 5, 7])                     // 🏠 ❔ 📖 ❔ (7 — значок q7.png)
  hold(zoneBtn(0))                                               // выход: очередь становится текущей
  await sleep(20)
  assert.deepEqual(queueNow(), [3, 7, 5, 7])
  press(zoneBtn(2))                                              // вне ввода короткое нажатие справа — ничего
  await sleep(30)
  assert.deepEqual(queueNow(), [3, 7, 5, 7])
  await sleep(2100)
  const before = phone.got.length
  hold(zoneBtn(1))                                               // автостарт
  await sleep(40)
  assert.equal(runBtn() !== undefined, true)
  assert.equal(imgs().includes('o3.png'), true)                  // идёт 🏠
  assert.deepEqual(queueNow(), [3, 7, 5, 7])                     // пока идёт первая 🏠, очередь выглядит так же
  skew += 30 * 60 * 1000 + 1500                                  // 🏠 прошла: пошла первая ❔
  await sleep(1300)
  assert.equal(imgs().includes('o1.png'), true)                  // выпала 💀 (не 🏠 слева, не 📖 справа, не 🤖)
  assert.deepEqual(queueNow(), [1, 5, 7])                        // 💀 📖 ❔: последняя ❔ ещё ждёт
  skew += 30 * 60 * 1000 + 1500                                  // 💀 прошла: пошла 📖
  await sleep(1300)
  assert.equal(imgs().includes('o5.png'), true)
  assert.deepEqual(queueNow(), [5, 7])
  skew += 30 * 60 * 1000 + 1500                                  // 📖 прошла: пошла последняя ❔ (слева 📖)
  await sleep(1300)
  assert.equal(imgs().includes('o2.png'), true)                  // выпала 🩸
  assert.deepEqual(queueNow(), [2])
  skew += 30 * 60 * 1000 + 1500
  await sleep(1300)
  await sleep(150)
  assert.equal(runBtn(), undefined)
  assert.deepEqual(queueNow(), [])                               // очередь кончилась
  const got = phone.got.slice(before)
  assert.equal(JSON.stringify(got).includes('❔'), false)         // телефону ❔ не уходит нигде
  const ql = got.find((p) => p.t === 'qlog')
  assert.equal(ql !== undefined && ql.q === '🏠💀📖🩸' && ql.m === '1111', true)   // в записи очереди — настоящие занятия
  core.setRandom()
})

await t('настройка длительности: обычное нажатие по центру очереди открывает экран 🌴 🩸 со значениями над ними и кнопками 5 10 15 20 / 30 45 60 90; выбор сразу работает; долгое нажатие закрывает', async () => {
  await sleep(2100)
  press(zoneBtn(1))
  await sleep(30)
  assert.equal(zoneBtn(0), undefined)                            // главный экран спрятан
  assert.equal(byImg('i0.png'), undefined)
  const nums = buttons().filter((w) => w.props.h === 87).sort((a, b) => a.props.y - b.props.y || a.props.x - b.props.x)
  assert.deepEqual(nums.map((w) => w.props.text), ['5', '10', '15', '20', '30', '45', '60', '90'])
  assert.equal(nums[0].props.y === nums[3].props.y && nums[4].props.y > nums[0].props.y && nums[4].props.y === nums[7].props.y, true)   // два ряда: 4 + 4
  const vals = () => buttons().filter((w) => w.props.h === 50).sort((a, b) => a.props.x - b.props.x).map((w) => w.props.text)
  assert.deepEqual(vals(), ['5', '30'])                          // над 🌴 — отдых 5, над 🩸 — занятие 30
  const palm = byImg('o7.png')
  const blood = byImg('o2.png')
  assert.equal(palm.props.x < blood.props.x, true)               // 🌴 левее 🩸
  assert.equal(palm.props.y > buttons().find((w) => w.props.h === 50).props.y, true)   // значения выше эмодзи
  assert.equal(palm.props.y + 90 <= nums[0].props.y, true)       // кнопки под эмодзи
  const cur = () => buttons().filter((w) => w.props.h === 87 && (w.props.normal_color === PINK || w.props.normal_color === GREEN)).map((w) => w.props.text + (w.props.normal_color === PINK ? 'p' : 'g'))
  assert.deepEqual(cur(), ['30p'])                               // выбрана 🩸: 30 розовая
  press(buttons().find((w) => w.props.h === 87 && w.props.text === '10'))
  await sleep(20)
  assert.deepEqual(vals(), ['5', '10'])
  assert.deepEqual(cur(), ['10p'])
  press(byImg('o7.png'))                                         // выбрать 🌴
  await sleep(20)
  assert.deepEqual(cur(), ['5g'])                                // у 🌴 зелёная
  press(buttons().find((w) => w.props.h === 87 && w.props.text === '20'))
  await sleep(20)
  assert.deepEqual(vals(), ['20', '10'])
  assert.deepEqual(cur(), ['20g'])
  hold(buttons().find((w) => w.props.h === 87 && w.props.text === '5'))   // долгое нажатие закрывает
  await sleep(30)
  assert.equal(zoneBtn(0) !== undefined, true)
  assert.equal(buttons().filter((w) => w.props.h === 87).length, 0)
  await sleep(1100)                                              // кнопки занятий возвращаются на следующем тике (раз в секунду)
  // занятие теперь 10 минут, отдых 20
  press(byImg('i2.png'))
  await sleep(40)
  assert.equal(['10:00', '09:59'].includes(runBtn().props.text), true)
  press(pinkTop())                                               // пятиминутная пауза берёт длину отдыха: 20 минут
  await sleep(40)
  assert.equal(['20:00', '19:59'].includes(greenBtn().props.text), true)
  hold(greenBtn())
  await sleep(40)
  assert.equal(runBtn(), undefined)
})

await t('настройка длительности: не открывается во время ввода очереди; выбор сохраняется на следующий запуск страницы; возвращаем 30 и 5', async () => {
  await sleep(2100)
  hold(zoneBtn(0))                                               // ввод очереди
  await sleep(2100)
  press(zoneBtn(1))
  await sleep(30)
  assert.equal(buttons().filter((w) => w.props.h === 87).length, 0)   // настройка не открылась
  hold(zoneBtn(0))                                               // выход
  await sleep(2100)
  press(zoneBtn(1))                                              // открыть и вернуть 30 / 5
  await sleep(30)
  press(buttons().find((w) => w.props.h === 87 && w.props.text === '5'))
  await sleep(20)
  press(byImg('o2.png'))
  press(buttons().find((w) => w.props.h === 87 && w.props.text === '30'))
  await sleep(20)
  assert.deepEqual(buttons().filter((w) => w.props.h === 50).sort((a, b) => a.props.x - b.props.x).map((w) => w.props.text), ['5', '30'])
  hold(byImg('o2.png'))
  await sleep(30)
  assert.equal(zoneBtn(0) !== undefined, true)
})

page.onDestroy()
console.log('\nВсе проверки страницы пройдены: ' + n)
process.exit(0)
