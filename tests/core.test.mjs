import assert from 'node:assert'
import * as core from '../shared/core.js'

const T = 1000000   // run=0 означает «не идёт», поэтому время в тестах начинаем не с нуля
const M = 60000
let n = 0
let bad = 0
function t(name, f) { try { f(); n++; console.log('ok  ' + name) } catch (e) { bad++; console.log('FAIL ' + name + '\n   ' + String(e.message).split('\n').slice(0, 6).join(' ') + '\n   ' + String(e.stack).split('\n').find((l) => l.includes('core.test.mjs'))) } }

t('шесть занятий, длительность занятия всегда полчаса (настройки нет)', () => {
  assert.equal(core.COUNT, 6)
  assert.equal(core.VAL, 30)
  const st = core.newState()
  assert.equal(core.fullMs(st), 30 * M)
  assert.equal(core.valueMs(st), 30 * M)
  assert.equal(core.areaVal, undefined)       // экрана настройки ценности нет
  assert.equal(core.toggleTest, undefined)    // тестового режима нет
  assert.equal(core.TEST_LEN, undefined)
  assert.equal(st.test, undefined)
})

t('промежуток = полчаса: событие через 30 минут, вибрация, отсчёт идёт дальше', () => {
  const st = core.newState()
  core.toggle(st, 0, T)
  assert.equal(core.label(st, core.remaining(st, 0, T)), '30')
  assert.equal(core.process(st, T + 29 * M).events.length, 0)
  const r = core.process(st, T + 30 * M)
  assert.equal(r.events.length, 1)
  assert.equal(r.fresh, true)
  const ev = r.events[0]
  assert.equal(ev.k, 'b'); assert.equal(ev.f, 1); assert.equal(ev.ms, 30 * M)
  assert.equal(ev.id, 'b0-' + (T + 30 * M))
  assert.equal(core.running(st, 0), true)
  assert.equal(core.remaining(st, 0, T + 30 * M), 30 * M)   // сразу пошёл следующий промежуток
})

t('экран был выключен: пропущенные промежутки засчитываются с настоящим временем', () => {
  const st = core.newState()
  core.toggle(st, 2, T)
  const r = core.process(st, T + 100 * M)           // прошло 3 промежутка и ещё 10 минут
  assert.equal(r.events.length, 3)
  assert.equal(r.events[2].ts, T + 90 * M)
  assert.equal(r.fresh, false)                      // давно — не вибрируем
  assert.equal(core.remaining(st, 2, T + 100 * M), 20 * M)
})

t('стоп: таймер обнуляется, на телефон уходит пройденное время', () => {
  const st = core.newState()
  core.toggle(st, 1, T)
  core.toggle(st, 1, T + 20 * M)                    // нажали ещё раз — стоп
  assert.equal(core.running(st, 1), false)
  assert.equal(st.out.length, 1)
  assert.equal(st.out[0].ms, 20 * M)
  assert.equal(st.out[0].f, 0)
  assert.equal(core.label(st, core.remaining(st, 1, T + 21 * M)), '30')   // снова равен ценности
})

t('стоп раньше секунды ничего не отправляет', () => {
  const st = core.newState()
  core.toggle(st, 1, T)
  core.toggle(st, 1, T + 500)
  assert.equal(st.out.length, 0)
})

t('запуск другого занятия останавливает прежнее и отправляет пройденное', () => {
  const st = core.newState()
  core.toggle(st, 0, T)
  core.toggle(st, 4, T + 12 * M)
  assert.equal(core.running(st, 0), false)
  assert.equal(core.running(st, 4), true)
  assert.equal(st.out.length, 1)
  assert.equal(st.out[0].i, 0)
  assert.equal(st.out[0].ms, 12 * M)
})

t('стоп сначала учитывает завершившийся промежуток', () => {
  const st = core.newState()
  core.toggle(st, 3, T)
  core.toggle(st, 3, T + 40 * M)                    // 30 минут уже прошло, 10 — следующего
  assert.equal(st.out.length, 2)
  assert.equal(st.out[0].f, 1)
  assert.equal(st.out[1].ms, 10 * M)
})

t('подтверждение и повторная отправка', () => {
  const st = core.newState()
  core.toggle(st, 0, T)
  core.process(st, T + 30 * M)
  assert.equal(core.due(st, T + 30 * M, 15000).length, 1)
  st.out[0].tried = T + 30 * M
  assert.equal(core.due(st, T + 30 * M + 1000, 15000).length, 0)
  assert.equal(core.due(st, T + 30 * M + 16000, 15000).length, 1)
  assert.equal(core.ack(st, st.out[0].id), true)
  assert.equal(st.out.length, 0)
})

t('сохранение и восстановление (в том числе старое сохранение v3)', () => {
  const st = core.newState()
  core.toggle(st, 1, T + 100)
  const back = core.restore(JSON.stringify(st))
  assert.equal(back.run[1], T + 100)
  // сохранение 1.23.0 с другой ценностью и тестовым режимом: val / test / ta игнорируются, занятие идёт дальше, длительность — полчаса
  const prev = core.restore(JSON.stringify({ v: 7, test: true, ta: T, val: 45, auto: false, run: [0, T, 0, 0, 0, 0], q: { k: '', s: 0, run: 0 }, out: [], queue: [], qs: null, mono: null, hold: null }))
  assert.equal(prev.run[1], T)
  assert.equal(prev.test, undefined)
  assert.equal(core.fullMs(prev), 30 * M)
  const old = core.restore(JSON.stringify({ v: 3, rem: [1, 2, 3, 4, 5, 6, 7, 8, 9], run: [0, 0, T, 0, 0, 0, 0, 0, 0], hold: -1, q: { s: 1, run: T }, out: [{ id: '0-5', i: 0, ts: 5 }] }))
  assert.equal(old.run[2], 0)                      // занятия версий до 6 переставлены — идущее не переносится
  assert.equal(old.q.s, 0)                         // цветные экраны из старых версий отбрасываются
  assert.equal(old.out.length, 1)
  const done = core.restore(JSON.stringify({ v: 4, run: [0, 0, 0, 0, 0, 0], q: { k: 'y', s: 2, run: T } }))
  assert.equal(core.overlayActive(done), false)    // закончившийся таймер из прошлой версии не возвращается
  assert.equal(core.fullMs(core.restore('мусор')), 30 * M)
  assert.equal(core.restore('').test, undefined)
})

t('очередь фиксированная: занятие, запущенное нажатием (моно), очередь не трогает — даже если стоит в ней первым', () => {
  const st = core.newState()
  st.queue = ['🩸', '🧬', '🩸']
  core.toggle(st, 2, T)                                   // 🩸 вручную
  core.process(st, T + 90 * M)                            // три полных промежутка
  assert.deepEqual(st.queue, ['🩸', '🧬', '🩸'])
  assert.equal(st.out.filter(e => e.k === 'b').length, 3) // минуты 🩸 телефону уходят как раньше
  assert.equal(st.qs, null)                               // запись очереди не начиналась
})

t('моно-занятие: запись для журнала — число полных получасов × 30; меньше 60 минут не уходит; неполный промежуток не считается', () => {
  const mo = (st) => st.out.filter(e => e.k === 'mo')
  const st = core.newState()
  core.toggle(st, 4, T)                                   // 🤖
  core.process(st, T + 100 * M)                           // три полных по 30
  core.toggle(st, 4, T + 100 * M)                         // стоп
  assert.equal(mo(st).length, 1)
  assert.equal(mo(st)[0].n, 3); assert.equal(mo(st)[0].v, 30); assert.equal(mo(st)[0].ts, T); assert.equal(core.EMOJI[mo(st)[0].i], '🤖')
  const s2 = core.newState()                              // один полный и неполный — 30 < 60, записи нет
  core.toggle(s2, 0, T)
  core.toggle(s2, 0, T + 50 * M)
  assert.equal(mo(s2).length, 0)
  const s3 = core.newState()                              // ровно два круга = 60 — уходит; запуск другого занятия тоже закрывает моно
  core.toggle(s3, 1, T)
  core.process(s3, T + 65 * M)
  core.toggle(s3, 4, T + 65 * M)
  assert.equal(mo(s3).length, 1); assert.equal(mo(s3)[0].n, 2)
  const back = core.newState()                            // идущее моно переживает перезапуск приложения
  core.toggle(back, 2, T)
  const again = core.restore(JSON.stringify(back))
  assert.equal(again.mono.n, 0); assert.equal(again.mono.i, 2)
})

t('очередь хранится вместе с состоянием, чистится от лишнего и не длиннее 12', () => {
  const st = core.newState()
  st.queue = ['🩸', '🏠', '🤖']
  const back = core.restore(JSON.stringify(st))
  assert.deepEqual(back.queue, ['🩸', '🏠', '🤖'])
  assert.deepEqual(core.cleanQueue(['🩸', '🍀', '🔍', 'x', 5, '💀']), ['🩸', '💀'])   // 🍀, 🔍 и мусор не попадают
  assert.deepEqual(core.cleanQueue(['🧭', '🏠']), ['🤖', '🏠'])                     // 🧭 из прежних версий — это 🤖
  assert.equal(core.cleanQueue(new Array(30).fill('🩸')).length, 12)
  assert.deepEqual(core.cleanQueue(undefined), [])
  // события «новая очередь» из версии 15 и «подарок» (до 1.14.0) при загрузке выбрасываются, остальные остаются
  const old = core.newState()
  old.out = [{ id: 'qs-1', k: 'qs', ts: T, q: ['🩸'], tried: 0 }, { id: 'g-1', k: 'g', ts: T, tried: 0 }, { id: 'b0-1', k: 'b', i: 0, ts: T, ms: M, f: 1, x: 0, tried: 0 }]
  const r = core.restore(JSON.stringify(old))
  assert.deepEqual(r.out.map((e) => e.id), ['b0-1'])
})

t('эмодзи занятий: 🧬 💀 🩸 / 🏠 🤖 📖 (🏠 — обычное занятие, 🧭 / 🍀 / 🔍 нет)', () => {
  assert.deepEqual(core.EMOJI, ['🧬', '💀', '🩸', '🏠', '🤖', '📖'])
  assert.equal(core.EMOJI.length, core.COUNT)
  assert.equal(core.SLOT_LEN, 6)
  // очередь из версии до 6 (другие эмодзи) при загрузке сбрасывается
  const oldSave = JSON.stringify({ v: 5, val: 45, run: [T, 0, 0, 0, 0, 0], q: { k: '', s: 0, run: 0 }, out: [], queue: ['🧬', '📖'] })
  const back = core.restore(oldSave)
  assert.deepEqual(back.queue, [])
})

t('перенос состояния версии 6 (1.22.0): занятия переставлены, серый таймер — это 🏠, события и очередь переписаны, покупки и подарки выброшены', () => {
  const old = {
    v: 6, test: false, auto: false, ta: 0, val: 30, run: [0, 0, 0, 0, T, 0], q: { k: '', s: 0, run: 0 },
    out: [{ id: 'a', k: 'b', i: 3, ts: T, ms: M, f: 1, tried: 0 }, { id: 'b', k: 'b', i: 6, ts: T, ms: M, f: 1, tried: 0 }, { id: 'c', k: 'p', e: '🌴', c: 1, ts: T, tried: 0 },
      { id: 'd', k: 'b', i: 7, ts: T, ms: M, f: 1, tried: 0 }, { id: 'e', k: 'b', i: 4, ts: T, ms: M, f: 1, tried: 0 }],
    queue: ['🧭', '🏠', '🔍', '🤖'], qs: null, mono: { i: 4, t0: T, n: 1, val: 30, x: 0 }, hold: null, fb: 5, fp: {}, sh: null
  }
  const r = core.restore(JSON.stringify(old))
  assert.equal(r.v, core.STATE_V)
  assert.equal(r.run[4], T)                                           // шла 🧭 (теперь 🤖)
  assert.equal(r.mono.i, 4)
  assert.deepEqual(r.out.map((e) => [e.id, core.EMOJI[e.i]]), [['a', '🤖'], ['b', '🏠'], ['e', '🤖']])   // 🤖 было 3, 🏠 было 6, 🧭 -> 🤖; 🍀 / покупка выброшены
  assert.deepEqual(r.queue, ['🤖', '🏠', '🤖'])
  assert.equal(r.sh, undefined)
  assert.equal(r.fb, undefined)
  const gray = core.restore(JSON.stringify({ ...old, run: [0, 0, 0, 0, 0, 0], q: { k: 'y', s: 1, run: T }, mono: { i: 6, t0: T, n: 0, val: 30, x: 0 } }))
  assert.equal(gray.run[3], T)                                        // идущий серый таймер продолжается как 🏠 с того же места круга
  assert.equal(gray.mono.i, 3)
  assert.equal(gray.q.s, 0)
})

t('автостарт: занятия идут по очереди, каждое один промежуток, в конце очереди автостарт выключается', () => {
  const st = core.newState()
  st.queue = ['🧬', '🩸', '🤖']
  core.startAuto(st, T)
  assert.equal(st.auto, true)
  assert.equal(st.run[0], T)
  assert.equal(core.process(st, T + 29 * M).events.length, 0)
  const r1 = core.process(st, T + 30 * M)
  assert.equal(r1.events.length, 1)
  assert.equal(r1.events[0].i, 0)
  assert.equal(r1.events[0].ms, 30 * M)                     // телефону — полная ценность 🩸
  assert.equal(r1.fresh, true)
  assert.deepEqual(st.queue, ['🩸', '🤖'])
  assert.equal(st.run[0], 0)
  assert.equal(st.run[2], T + 30 * M)                        // следующее началось ровно в момент окончания прежнего
  assert.equal(st.auto, true)
  core.process(st, T + 60 * M)
  assert.equal(st.run[4], T + 60 * M)
  assert.deepEqual(st.queue, ['🤖'])
  const r3 = core.process(st, T + 90 * M)
  assert.equal(r3.events[0].i, 4)
  assert.deepEqual(st.queue, [])
  assert.equal(st.auto, false)
  assert.equal(core.anyRunning(st), false)                   // очередь кончилась — ничего не идёт, по кругу не крутится
  assert.equal(st.out.filter(e => e.k === 'b').length, 3)   // три события занятий (плюс запись очереди «qr», она отдельная)
})

t('автостарт: экран был выключен — пропущенные занятия засчитываются с настоящим временем, лишнего не запускается', () => {
  const st = core.newState()
  st.queue = ['🧬', '🩸', '🤖']
  core.startAuto(st, T)
  const r = core.process(st, T + 100 * M)
  assert.deepEqual(r.events.map((e) => e.i), [0, 2, 4])
  assert.deepEqual(r.events.map((e) => e.ts), [T + 30 * M, T + 60 * M, T + 90 * M])
  assert.equal(r.fresh, false)                               // сигнал подаётся только для свежих событий
  assert.equal(st.auto, false)
  assert.equal(core.anyRunning(st), false)
  // середина очереди: два занятия засчитаны, третье идёт
  const s2 = core.newState()
  s2.queue = ['🧬', '🩸', '🤖']
  core.startAuto(s2, T)
  core.process(s2, T + 70 * M)
  assert.equal(s2.auto, true)
  assert.equal(s2.run[4], T + 60 * M)
  assert.deepEqual(s2.queue, ['🤖'])
})

t('автостарт: стоп занятия (нажатие, другое занятие, остановка совсем) выключает автостарт', () => {
  const mk = () => { const s = core.newState(); s.queue = ['🧬', '🩸', '🤖']; core.startAuto(s, T); return s }
  const a = mk()
  core.toggle(a, 0, T + 10 * M)                              // стоп идущего
  assert.equal(a.auto, false)
  assert.equal(core.anyRunning(a), false)
  assert.deepEqual(a.queue, ['🧬', '🩸', '🤖'])              // очередь не тронута
  assert.equal(a.out.length, 1)                              // пройденное время ушло
  assert.equal(a.out[0].ms, 10 * M)
  const b = mk()
  core.toggle(b, 3, T + 10 * M)                              // другое занятие
  assert.equal(b.auto, false)
  assert.equal(b.run[3], T + 10 * M)
  assert.equal(b.run[0], 0)
})

t('автостарт: включается только когда ничего не идёт и очередь не пуста', () => {
  const a = core.newState()
  core.startAuto(a, T)
  assert.equal(a.auto, false)                                // очередь пуста
  const b = core.newState()
  b.queue = ['🩸']
  core.toggle(b, 3, T)
  core.startAuto(b, T + M)
  assert.equal(b.auto, false)                                // уже что-то идёт
  assert.equal(b.run[2], 0)
  // «автостарт включён, но ничего не идёт» (битое сохранение) — выключается сам
  const c = core.newState()
  c.auto = true
  core.process(c, T)
  assert.equal(c.auto, false)
})

t('автостарт: будильники — первая граница и сколько их ещё впереди', () => {
  const st = core.newState()
  st.queue = ['🧬', '🩸', '🤖']
  core.startAuto(st, T)
  const d = core.nextDue(st)
  assert.equal(d.length, 3)                                  // с 1.26.0 границы автостарта названы поимённо: по одной на пункт очереди (там могут быть 🌴 другой длины)
  assert.equal(d[0].t, T + 30 * M)
  assert.equal(d[0].kind, 'hour')
  assert.equal(d[0].n, 2)                                    // границ три: после первой ещё две
  assert.equal(d[1].t, T + 60 * M); assert.equal(d[1].n, 1)
  assert.equal(d[2].t, T + 90 * M); assert.equal(d[2].n, 0)
  core.process(st, T + 30 * M)
  assert.equal(core.nextDue(st)[0].n, 1)
  assert.equal(core.nextDue(st)[0].t, T + 60 * M)
  // обычные занятия — без n (цепочка без ограничения, как раньше)
  const o = core.newState()
  core.toggle(o, 0, T)
  assert.equal(core.nextDue(o)[0].n, undefined)
})

t('вызов очереди из ячейки долгим нажатием: пусто — шесть; ровно шесть в очереди — добавить ещё шесть (12), любые; уже 12 или другое число — заменить шестью', () => {
  const A = ['🧬', '💀', '🩸', '🤖', '🤖', '📖']
  const B = ['📖', '🤖', '🤖', '🩸', '💀', '🧬']
  assert.deepEqual(core.slotQueue([], A), A)                               // очередь пуста — шесть из ячейки
  assert.deepEqual(core.slotQueue(A, A), A.concat(A))                      // та же ячейка ещё раз — 12
  assert.deepEqual(core.slotQueue(A, B), A.concat(B))                      // другая ячейка — тоже добавляется: 12 из двух разных
  assert.deepEqual(core.slotQueue(A.concat(B), A), A)                      // уже 12 — заменяется шестью нажатой ячейки
  assert.deepEqual(core.slotQueue(A.concat(A), B), B)
  assert.deepEqual(core.slotQueue(['🏠', '📖'], A), A)                     // не шесть — замена
  assert.deepEqual(core.slotQueue(A.slice(1), A), A)                       // из шести уже убрано занятие (конец промежутка): пять — замена
  assert.equal(core.slotQueue(A, []), null)                                // пустая ячейка — ничего
  assert.equal(core.slotQueue(A, A.slice(0, 5)), null)                     // в ячейке не шесть — ничего
  const q = core.slotQueue(A, B)
  assert.equal(q.length, core.QUEUE_MAX)                                    // две очереди помещаются ровно
})

t('запись очереди для телефона: уходит один раз — при удалении недоделанной и при полном выполнении', () => {
  const Q = ['📖', '🏠', '📖', '🏠', '📖', '🏠']
  const st = core.newState()
  st.queue = Q.slice()
  st.auto = true; st.ta = T
  core.startAuto(st, T)
  core.process(st, T + 3 * 30 * M + 10 * M)          // три занятия готовы, четвёртое на середине
  assert.equal(st.queue.length, 3)
  assert.equal(st.out.filter(e => e.k === 'qr').length, 0)   // в очереди ещё есть эмодзи — телефону ничего
  st.auto = false
  const ev = core.setQueue(st, [], T + 4 * 30 * M)    // очередь удалена
  assert.equal(ev.k, 'qr'); assert.equal(ev.ts, T); assert.equal(ev.v, 30)
  assert.equal(ev.q, Q.join('')); assert.equal(ev.m, '111000')
  assert.equal(st.qs, null)
  const st2 = core.newState()
  st2.queue = Q.slice()
  core.startAuto(st2, T)
  core.process(st2, T + 6 * 30 * M)                    // выполнено всё
  const all = st2.out.filter(e => e.k === 'qr')
  assert.equal(all.length, 1); assert.equal(all[0].m, '111111'); assert.equal(all[0].ts, T)
  const st3 = core.newState()
  st3.queue = Q.slice()
  assert.equal(core.setQueue(st3, [], T), null)       // ничего не выполнено — записи нет
})

t('нажатие на экран = временная пауза 🩸: занятие замораживается, автостарт ждёт, возврат с того же места; 🩸 — моно и в журнал от часа', () => {
  // моно 🤖 (ценность 30): 10 минут прошло, нажатие -> 🩸 идёт 65 минут, нажатие -> 🤖 продолжает с 10-й минуты
  const st = core.newState()
  core.toggle(st, 4, T)
  core.tapOverlay(st, T + 10 * M)
  assert.equal(st.run[4], 0)
  assert.equal(st.run[2], T + 10 * M)
  assert.equal(core.overlayKind(st), 'a')
  core.tapOverlay(st, T + 75 * M)
  assert.equal(st.hold, null)
  assert.equal(st.run[2], 0)
  assert.equal(st.run[4], T + 65 * M)                      // 75 - 10: круг продолжается с той же минуты
  assert.equal(core.remaining(st, 4, T + 75 * M), 20 * M)
  const mo = st.out.filter(e => e.k === 'mo')
  assert.equal(mo.length, 1)                               // два полных круга 🩸 по 30 = 60 >= 60
  assert.equal(core.EMOJI[mo[0].i], '🩸')
  assert.equal(mo[0].n, 2)
  assert.equal(st.mono.i, 4)                               // моно 🤖 продолжается
  // автостарт: 🏠 первым — пауза не закрывает его, возврат включает автостарт
  const sa = core.newState()
  sa.queue = ['🏠', '📖']
  core.startAuto(sa, T)
  core.tapOverlay(sa, T + 5 * M)
  assert.equal(sa.auto, false)
  assert.equal(sa.q.s, 0)
  assert.equal(sa.hold.a, 3)                               // 🏠 — обычное занятие, замораживается как все
  core.process(sa, T + 50 * M)                             // 🩸 идёт, очередь не двигается
  assert.deepEqual(sa.queue, ['🏠', '📖'])
  core.tapOverlay(sa, T + 50 * M)
  assert.equal(sa.auto, true)
  assert.equal(sa.run[3], T + 45 * M)
  core.process(sa, T + 75 * M)                             // 🏠 закрылся на 30-й минуте своего круга, пошёл 📖
  assert.deepEqual(sa.queue, ['📖'])
  // 🩸 уже идёт обычным запуском — нажатие ничего не делает; остановить совсем во время паузы отпускает замороженное
  const sb = core.newState()
  core.toggle(sb, 2, T)
  assert.equal(core.tapOverlay(sb, T + M).changed, false)
  const sc = core.newState()
  core.toggle(sc, 4, T)
  core.tapOverlay(sc, T + 10 * M)
  core.stopAll(sc, T + 20 * M)
  assert.equal(sc.hold, null)
  assert.equal(core.anyRunning(sc), false)
  assert.equal(sc.out.filter(e => e.k === 'b' && e.f === 0).length, 2)   // и 🩸, и замороженное 🤖 отправили пройденное
  // перезапуск приложения в паузе ничего не теряет
  const sd = core.newState()
  sd.queue = ['🤖', '📖']
  core.startAuto(sd, T)
  core.tapOverlay(sd, T + 7 * M)
  const sr = core.restore(JSON.stringify(sd))
  assert.equal(sr.hold.a, 4)
  assert.equal(sr.hold.auto, true)
  assert.equal(sr.hold.el, 7 * M)
})


// ===================== ЗЕЛЁНАЯ ПАУЗА НА ПЯТЬ МИНУТ (1.23.0) =====================
t('🏠 — обычное занятие: свой розовый экран, круг по ценности 🩸, событие blood-вида для 🏠, очередь не трогает (моно)', () => {
  const st = core.newState()
  st.queue = ['🏠', '🧬']
  core.toggle(st, 3, T)
  assert.equal(core.overlayKind(st), 'a')
  assert.equal(core.EMOJI[core.activeIdx(st)], '🏠')
  const r = core.process(st, T + 30 * M)
  assert.equal(r.events.length, 1)
  assert.equal(core.EMOJI[r.events[0].i], '🏠')
  assert.equal(r.events[0].ms, 30 * M)
  assert.deepEqual(st.queue, ['🏠', '🧬'])
})

t('пауза: идёт занятие — по нажатию на верх весь экран зелёный, занятие заморожено, цифры 05:00, телефону ничего не уходит', () => {
  const st = core.newState()
  core.toggle(st, 4, T)
  const r = core.startPause(st, T + 10 * M)
  assert.equal(r.changed, true)
  assert.equal(core.overlayKind(st), 'g')
  assert.equal(st.run[4], 0)
  assert.equal(st.hold.el, 10 * M)
  assert.equal(core.clock(core.ovLeftAny(st, T + 10 * M)), '05:00')
  assert.equal(core.clock(core.ovLeftAny(st, T + 12 * M + 1000)), '02:59')
  assert.deepEqual(core.ovTop(st), [])                                   // на зелёном экране очереди и значков нет
  assert.equal(core.activeIdx(st), -1)
  assert.equal(core.anyRunning(st), true)
  assert.equal(st.out.length, 0)
  assert.equal(core.startPause(st, T + 11 * M).changed, false)            // вторая пауза поверх — ничего
  assert.equal(core.tapOverlay(st, T + 11 * M).changed, false)            // нажатие 🩸 на зелёном — ничего
})

t('пауза кончилась (5 минут): само возвращается розовый экран, занятие продолжается с того же места круга, ovDone / ovFresh для вибрации', () => {
  const st = core.newState()
  core.toggle(st, 4, T)
  core.startPause(st, T + 10 * M)
  assert.equal(core.process(st, T + 14 * M + 59000).ovDone, false)
  const r = core.process(st, T + 15 * M + 2000)
  assert.equal(r.ovDone, true); assert.equal(r.ovKind, 'g'); assert.equal(r.ovFresh, true)
  assert.equal(core.overlayKind(st), 'a')
  assert.equal(st.hold, null)
  assert.equal(st.run[4], T + 5 * M)                                      // пауза не засчитана: осталось 20 минут круга, как и было
  assert.equal(core.remaining(st, 4, T + 15 * M), 20 * M)
  assert.equal(st.mono.i, 4)
  assert.equal(st.out.length, 0)
})

t('пауза и закрытое приложение: пауза кончилась давно — занятие вернулось в момент её конца, пропущенные границы засчитаны с настоящим временем', () => {
  const st = core.newState()
  core.toggle(st, 4, T)
  core.startPause(st, T + 10 * M)
  const r = core.process(st, T + 100 * M)
  assert.deepEqual(r.events.map((e) => (e.ts - T) / M), [35, 65, 95])   // конец паузы на 15-й минуте, до границы ещё 20 минут
  assert.equal(r.ovDone, true); assert.equal(r.ovFresh, false)
  assert.equal(st.mono.n, 3)
})

t('пауза: нажатие на зелёный экран возвращает занятие раньше срока; долгое — остановка совсем (пройденное шлётся, моно-запись тоже)', () => {
  const st = core.newState()
  core.toggle(st, 0, T)
  core.startPause(st, T + 10 * M)
  const e = core.endPause(st, T + 12 * M)
  assert.equal(e.changed, true)
  assert.equal(core.overlayKind(st), 'a')
  assert.equal(st.run[0], T + 2 * M)                                      // осталось 20 минут
  assert.equal(core.endPause(st, T + 13 * M).changed, false)              // пауза уже кончилась
  const s2 = core.newState()
  core.toggle(s2, 0, T)
  core.startPause(s2, T + 40 * M)                                         // один полный круг и 10 минут
  core.stopAll(s2, T + 42 * M)
  assert.equal(core.overlayKind(s2), '')
  assert.equal(s2.hold, null); assert.equal(s2.q.s, 0)
  assert.deepEqual(s2.out.filter((x) => x.k === 'b').map((x) => [x.f, x.ms / M]), [[1, 30], [0, 10]])
  assert.equal(s2.out.filter((x) => x.k === 'mo').length, 0)              // 30 минут < 60 — в журнал не идёт
})

t('пауза и автостарт: очередь стоит, автостарт возвращается после паузы и идёт по очереди; пауза не закрывает занятие', () => {
  const st = core.newState()
  st.queue = ['🏠', '🤖', '📖']
  core.startAuto(st, T)
  core.startPause(st, T + 10 * M)
  assert.equal(st.auto, false); assert.equal(st.hold.auto, true)
  assert.deepEqual(st.queue, ['🏠', '🤖', '📖'])
  core.process(st, T + 14 * M)
  assert.deepEqual(core.ovTop(st), [])
  core.process(st, T + 16 * M)
  assert.equal(st.auto, true)
  assert.equal(st.run[3], T + 5 * M)
  assert.deepEqual(core.ovTop(st), ['🏠', '🤖', '📖'])                    // розовый: снова остаток очереди
  core.process(st, T + 36 * M)                                            // 🏠 закрылся на 35-й минуте, пошёл 🤖
  assert.deepEqual(st.queue, ['🤖', '📖'])
  assert.equal(st.run[4], T + 35 * M)
})

t('пауза и 🩸-пауза не мешают друг другу: во время 🩸-паузы зелёную не включить; зелёную можно включить на 🩸, идущем обычным запуском', () => {
  const st = core.newState()
  core.toggle(st, 4, T)
  core.tapOverlay(st, T + 5 * M)                                          // 🩸 вместо 🤖
  assert.equal(core.startPause(st, T + 6 * M).changed, false)
  const s2 = core.newState()
  core.toggle(s2, 2, T)
  assert.equal(core.startPause(s2, T + 6 * M).changed, true)
  core.process(s2, T + 12 * M)
  assert.equal(s2.run[2], T + 5 * M)                                       // пауза 6-я — 11-я минуты, круг продолжается с 6-й
  assert.equal(core.startPause(core.newState(), T).changed, false)   // ничего не идёт — паузы нет
})

t('пауза: ровно пять минут; сохранение и восстановление; будильники — конец паузы и конец круга после неё', () => {
  const st = core.newState()
  core.toggle(st, 4, T)
  core.startPause(st, T + 5000)
  assert.equal(core.ovLen(st), 5 * M)
  assert.equal(core.process(st, T + 5 * M + 4999).ovDone, false)
  assert.equal(core.process(st, T + 5 * M + 5000).ovDone, true)
  const s = core.newState()
  core.toggle(s, 4, T)
  core.startPause(s, T + 10 * M)
  const back = core.restore(JSON.stringify(s))
  assert.equal(core.overlayKind(back), 'g')
  assert.equal(back.hold.el, 10 * M); assert.equal(back.hold.z, 1)
  assert.equal(back.mono, null)                                              // моно хранится в паузе, а не в состоянии
  assert.equal(back.hold.mono.i, 4)
  const plan = core.alarmPlan(s, 3)
  const kinds = plan.filter((p) => p.url === 'app-service/alarm').map((p) => p.param.split('|')[0] + '@' + Math.round((+p.param.split('|')[1] * 1000 - T) / M))
  assert.deepEqual(kinds.slice(0, 2), ['quick@15', 'hour@35'])
  const bad = JSON.parse(JSON.stringify(s)); bad.hold = null                  // зелёный экран без замороженного занятия — мусор
  assert.equal(core.overlayKind(core.restore(JSON.stringify(bad))), '')
})

const mins = (arr) => arr.map((x) => Math.round((x.ts - T) / M))

t('отдых по расписанию: 🌴 как пункт очереди выбрасывается; по умолчанию отдых выключен, в очередях включён, в моно выключен; настройки принимают только 0–3', () => {
  assert.deepEqual(core.cleanQueue(['🌴', '🩸', 'x', '🌴']), ['🩸'])
  const st = core.newState()
  assert.equal(st.rf, 0)
  assert.equal(st.rq, 1)
  assert.equal(st.rn, 0)
  assert.equal(core.restOn(st, 'q'), false)                      // частота «выкл.»
  assert.equal(core.setRestFreq(st, 4), false)
  assert.equal(core.setRestFreq(st, 1.5), false)
  assert.equal(core.setRestFreq(st, 2), true)
  assert.equal(core.setRestFreq(st, 2), false)                   // то же значение
  assert.equal(core.restOn(st, 'q'), true)
  assert.equal(core.restOn(st, 'm'), false)
  assert.equal(core.toggleRestMode(st, 'm'), true)
  assert.equal(core.restOn(st, 'm'), true)
  assert.equal(core.toggleRestMode(st, 'q'), false)
  assert.equal(core.restOn(st, 'q'), false)
  const back = core.restore(JSON.stringify(st))                  // переживает перезапуск
  assert.equal(back.rf, 2)
  assert.equal(back.rq, 0)
  assert.equal(back.rn, 1)
  const old = core.restore(JSON.stringify({ v: 7, run: [0, 0, 0, 0, 0, 0], q: { k: '', s: 0, run: 0 }, out: [], queue: [] }))   // сохранение 1.28.0: настроек отдыха нет
  assert.equal(old.rf, 0)
  assert.equal(old.rq, 1)
  assert.equal(old.rn, 0)
  const bad = core.restore(JSON.stringify({ v: 7, run: [0, 0, 0, 0, 0, 0], rf: 9, rq: 'x', rn: 7, rc: 50, q: { k: '', s: 0, run: 0 }, out: [], queue: [] }))
  assert.equal(bad.rf, 0)
  assert.equal(bad.rn, 0)
  assert.equal(bad.rc, 0)
})

t('отдых после каждого занятия (1) в очереди: зелёный экран с остатком очереди, потом следующее; после последнего занятия отдыха нет; телефону об отдыхе ничего не уходит', () => {
  const st = core.newState()
  st.queue = ['🧬', '🩸', '📖']
  st.rf = 1
  core.startAuto(st, T)
  assert.equal(core.overlayKind(st), 'a')                        // сначала занятие
  let r = core.process(st, T + 30 * M)
  assert.equal(r.events.length, 1)
  assert.equal(core.overlayKind(st), 'g')                        // после занятия — отдых
  assert.equal(st.q.p, 1)
  assert.equal(st.q.run, T + 30 * M)
  assert.deepEqual(st.queue, ['🩸', '📖'])                       // выполненное убрано, отдых в очереди не стоит
  assert.deepEqual(core.ovTop(st), ['🩸', '📖'])                  // сверху остаток очереди, как у занятия (⏸ над ним рисует страница)
  assert.equal(core.activeIdx(st), -1)                           // снизу — 🌴 (рисует страница)
  assert.equal(core.anyRunning(st), true)
  assert.equal(core.ovLeftAny(st, T + 30 * M), 5 * M)            // по умолчанию отдых 5 минут
  assert.equal(core.endPause(st, T + 31 * M).changed, false)     // нажатие на зелёный экран отдых не прерывает
  assert.equal(core.tapOverlay(st, T + 31 * M).changed, false)
  assert.equal(core.startPause(st, T + 31 * M).changed, false)
  r = core.process(st, T + 35 * M - 1)
  assert.equal(r.ovDone, false)
  r = core.process(st, T + 35 * M)
  assert.equal(r.ovDone, true)
  assert.equal(r.events.length, 0)                               // отдых телефону ничего не шлёт
  assert.equal(st.run[2], T + 35 * M)                            // 🩸 началась в момент конца отдыха
  assert.deepEqual(st.queue, ['🩸', '📖'])
  assert.deepEqual(core.ovTop(st), ['🩸', '📖'])
  r = core.process(st, T + 65 * M)
  assert.equal(core.overlayKind(st), 'g')
  assert.deepEqual(core.ovTop(st), ['📖'])
  core.process(st, T + 70 * M)
  assert.equal(st.run[5], T + 70 * M)
  r = core.process(st, T + 100 * M)                              // 📖 — последнее: после него отдыха нет
  assert.equal(core.overlayKind(st), '')
  assert.equal(st.auto, false)
  assert.equal(core.anyRunning(st), false)
  assert.deepEqual(st.queue, [])
  assert.equal(st.out.filter((e) => e.k === 'b').length, 3)
  const qr = st.out.find((e) => e.k === 'qr')
  assert.equal(qr.q, '🧬🩸📖')
  assert.equal(qr.m, '111')
  assert.equal(JSON.stringify(st.out).includes('🌴'), false)
  // всё сразу (приложение было закрыто): те же границы
  const c = core.newState()
  c.queue = ['🧬', '🩸', '📖']
  c.rf = 1
  core.startAuto(c, T)
  const rr = core.process(c, T + 200 * M)
  assert.deepEqual(mins(rr.events), [30, 65, 100])
  assert.equal(c.auto, false)
  assert.equal(core.overlayKind(c), '')
})

t('отдых после каждого второго (2) и третьего (3) занятия; счёт идёт с начала очереди; выкл. и «в очередях» выключено — отдыха нет', () => {
  const run = (rf, rq, q) => {
    const st = core.newState()
    st.queue = q.slice()
    st.rf = rf
    st.rq = rq
    core.startAuto(st, T)
    return { st: st, r: core.process(st, T + 400 * M) }
  }
  const five = ['🧬', '💀', '🩸', '🏠', '🤖']
  assert.deepEqual(mins(run(2, 1, five).r.events), [30, 60, 95, 125, 160])    // отдых после 2-го и 4-го
  assert.deepEqual(mins(run(3, 1, five).r.events), [30, 60, 90, 125, 155])    // отдых после 3-го
  assert.deepEqual(mins(run(3, 1, ['🧬', '💀', '🩸']).r.events), [30, 60, 90])   // после последнего отдыха нет
  assert.deepEqual(mins(run(0, 1, five).r.events), [30, 60, 90, 120, 150])    // выкл.
  assert.deepEqual(mins(run(1, 0, five).r.events), [30, 60, 90, 120, 150])    // отдых в очередях выключен
  // по шагам: после 2-го занятия отдых, после 1-го — нет
  const st = core.newState()
  st.queue = five.slice()
  st.rf = 2
  core.startAuto(st, T)
  core.process(st, T + 30 * M)
  assert.equal(core.overlayKind(st), 'a')
  core.process(st, T + 60 * M)
  assert.equal(core.overlayKind(st), 'g')
  assert.equal(st.rc, 0)                                          // счётчик сброшен отдыхом
  core.process(st, T + 65 * M)
  assert.equal(core.overlayKind(st), 'a')
  // длина отдыха настраивается
  const d = core.newState()
  d.queue = ['🧬', '🩸']
  d.rf = 1
  core.setDur(d, 'r', 20, T)
  core.startAuto(d, T)
  core.process(d, T + 30 * M)
  assert.equal(core.ovLeftAny(d, T + 30 * M), 20 * M)
  assert.equal(core.process(d, T + 50 * M - 1).ovDone, false)
  assert.equal(core.process(d, T + 50 * M).ovDone, true)
})

t('отдых в очереди: остановка совсем оставляет очередь; сохранение и перезапуск; мусорное состояние сбрасывается', () => {
  const st = core.newState()
  st.queue = ['🧬', '🩸']
  st.rf = 1
  core.startAuto(st, T)
  core.process(st, T + 30 * M)                                    // отдых идёт
  const back = core.restore(JSON.stringify(st))
  assert.equal(core.overlayKind(back), 'g')
  assert.equal(back.q.p, 1)
  assert.equal(back.auto, true)
  assert.deepEqual(back.queue, ['🩸'])
  const bad1 = JSON.parse(JSON.stringify(st)); bad1.auto = false                      // отдых без автостарта — мусор
  assert.equal(core.overlayKind(core.restore(JSON.stringify(bad1))), '')
  const bad2 = JSON.parse(JSON.stringify(st)); bad2.queue = []                         // отдыхать не перед чем — мусор
  assert.equal(core.overlayKind(core.restore(JSON.stringify(bad2))), '')
  core.stopAll(st, T + 32 * M)
  assert.equal(core.overlayKind(st), '')
  assert.equal(st.auto, false)
  assert.deepEqual(st.queue, ['🩸'])                              // очередь осталась (а после занятия новый автостарт начнёт с неё)
  assert.equal(st.rc, 0)
  assert.equal(st.out.filter((e) => e.k === 'b').length, 1)      // ушло только выполненное занятие
})

t('отдых в моно: после каждого 1-го / 2-го / 3-го полного промежутка (если включено «Моно»), занятие потом продолжается; по умолчанию выключен', () => {
  const off = core.newState()
  off.rf = 2
  core.toggle(off, 0, T)
  core.process(off, T + 130 * M)
  assert.equal(core.overlayKind(off), 'a')                        // «Моно» выключено — отдыха нет
  const st = core.newState()
  st.rf = 2
  st.rn = 1
  core.toggle(st, 0, T)                                           // 🧬 нажатием — моно
  let r = core.process(st, T + 30 * M)
  assert.equal(r.events.length, 1)
  assert.equal(core.overlayKind(st), 'a')                         // после первого промежутка отдыха нет
  r = core.process(st, T + 60 * M)
  assert.equal(r.events.length, 1)
  assert.equal(core.overlayKind(st), 'g')                         // после второго — отдых
  assert.equal(st.q.p, 1)
  assert.equal(st.q.m, 0)
  assert.equal(st.run[0], 0)
  assert.deepEqual(core.ovTop(st), ['🔄', '🧬'])                  // как на розовом экране моно
  assert.equal(core.anyRunning(st), true)
  assert.equal(core.endPause(st, T + 61 * M).changed, false)
  r = core.process(st, T + 65 * M)
  assert.equal(r.ovDone, true)
  assert.equal(core.overlayKind(st), 'a')
  assert.equal(st.run[0], T + 65 * M)                             // занятие пошло дальше новым промежутком
  r = core.process(st, T + 125 * M)                               // 95 и 125
  assert.deepEqual(mins(r.events), [95, 125])
  assert.equal(core.overlayKind(st), 'g')
  assert.equal(st.mono.n, 4)
  core.stopAll(st, T + 126 * M)                                   // остановка на отдыхе: запись моно закрывается
  assert.equal(st.mono, null)
  assert.equal(core.overlayKind(st), '')
  assert.equal(st.out.filter((e) => e.k !== 'b').length, 1)
  // всё сразу (приложение было закрыто)
  const c = core.newState()
  c.rf = 2
  c.rn = 1
  core.toggle(c, 0, T)
  const rr = core.process(c, T + 300 * M)
  assert.deepEqual(mins(rr.events), [30, 60, 95, 125, 160, 190, 225, 255, 290])
  assert.equal(core.overlayKind(c), 'a')
  assert.equal(c.run[0], T + 290 * M)
  // сохранение на отдыхе
  const m = core.newState()
  m.rf = 1
  m.rn = 1
  core.toggle(m, 3, T)
  core.process(m, T + 30 * M)
  const back = core.restore(JSON.stringify(m))
  assert.equal(core.overlayKind(back), 'g')
  assert.equal(back.q.m, 3)
  assert.equal(back.mono.i, 3)
  const bad = JSON.parse(JSON.stringify(m)); bad.mono = null                           // отдых без моно-занятия — мусор
  assert.equal(core.overlayKind(core.restore(JSON.stringify(bad))), '')
})

t('отдых: во время 🩸-паузы и 5-минутной паузы расписание не вмешивается; новая очередь и новый запуск сбрасывают счётчик', () => {
  const st = core.newState()
  st.rf = 1
  st.rn = 1
  core.toggle(st, 0, T)
  core.tapOverlay(st, T + 10 * M)                                  // 🩸-пауза: идёт 🩸 как моно, 🧬 заморожена
  core.process(st, T + 45 * M)                                     // 🩸 прошла полный промежуток (с T+10 до T+40)
  assert.equal(core.overlayKind(st), 'a')                          // отдыха нет
  const q = core.newState()
  q.rf = 3
  q.queue = ['🧬', '🩸', '📖', '🏠']
  core.startAuto(q, T)
  core.process(q, T + 30 * M)
  assert.equal(q.rc, 1)
  core.setQueue(q, ['🤖'], T + 31 * M)
  assert.equal(q.rc, 0)
  core.stopAll(q, T + 32 * M)
  core.startAuto(q, T + 40 * M)
  assert.equal(q.rc, 0)
})

t('отдых: будильники стоят на каждой границе занятия и на каждом конце отдыха, страница — только на первую', () => {
  const st = core.newState()
  st.queue = ['🧬', '🩸', '📖']
  st.rf = 1
  core.startAuto(st, T)
  let d = core.nextDue(st)
  assert.deepEqual(d.map((x) => Math.round((x.t - T) / M)), [30, 35, 65, 70, 100])
  assert.deepEqual(d.map((x) => x.n), [4, 3, 2, 1, 0])
  const plan = core.alarmPlan(st, 12)
  const svc = plan.filter((p) => p.url === 'app-service/alarm').map((p) => Math.round((+p.param.split('|')[1] * 1000 - T) / M))
  assert.deepEqual(svc, [30, 35, 65, 70, 100])
  assert.equal(plan.filter((p) => p.url === 'page/index').length, 1)
  core.process(st, T + 30 * M)                                     // идёт отдых: первой границей стал его конец
  d = core.nextDue(st)
  assert.deepEqual(d.map((x) => Math.round((x.t - T) / M)), [35, 65, 70, 100])
  // по второму занятию: отдых после каждого второго
  const s2 = core.newState()
  s2.queue = ['🧬', '🩸', '📖', '🏠']
  s2.rf = 2
  core.startAuto(s2, T)
  assert.deepEqual(core.nextDue(s2).map((x) => Math.round((x.t - T) / M)), [30, 60, 65, 95, 125])
  // отдых в очередях выключен — границы как у обычной очереди
  s2.rq = 0
  assert.deepEqual(core.nextDue(s2).map((x) => Math.round((x.t - T) / M)), [30, 60, 90, 120])
  // длина отдыха 20 минут
  const s3 = core.newState()
  s3.queue = ['🧬', '🩸']
  s3.rf = 1
  core.setDur(s3, 'r', 20, T)
  core.startAuto(s3, T)
  assert.deepEqual(core.nextDue(s3).map((x) => Math.round((x.t - T) / M)), [30, 50, 80])
  // моно с отдыхом: неровные границы, по одной на каждый промежуток и каждый отдых
  const m = core.newState()
  m.rf = 2
  m.rn = 1
  core.toggle(m, 0, T)
  const md = core.nextDue(m)
  assert.deepEqual(md.slice(0, 6).map((x) => Math.round((x.t - T) / M)), [30, 60, 65, 95, 125, 130])
  assert.equal(md.length, core.ALARM_AHEAD)
  core.process(m, T + 60 * M)                                      // отдых идёт: первая граница — его конец
  assert.deepEqual(core.nextDue(m).slice(0, 4).map((x) => Math.round((x.t - T) / M)), [65, 95, 125, 130])
  // моно без отдыха — как раньше: одна граница
  const o = core.newState()
  core.toggle(o, 0, T)
  assert.equal(core.nextDue(o).length, 1)
})

t('длительность настраивается (5 10 15 20 30 45 60 90): занятие 🩸 и отдых 🌴; во время занятия нельзя; кривое значение не принимается; переживает перезапуск', () => {
  assert.deepEqual(core.DURS, [5, 10, 15, 20, 30, 45, 60, 90])
  const st = core.newState()
  assert.equal(core.workMin(st), 30)
  assert.equal(core.restMin(st), 5)
  assert.equal(core.setDur(st, 'w', 45, T), true)
  assert.equal(core.fullMs(st), 45 * M)
  assert.equal(core.valueMs(st), 45 * M)
  assert.equal(core.label(st, core.remaining(st, 0, T)), '45')
  assert.equal(core.setDur(st, 'r', 20, T), true)
  assert.equal(core.ovLen(st), 20 * M)
  assert.equal(core.setDur(st, 'w', 7, T), false)             // не из списка
  assert.equal(core.setDur(st, 'x', 10, T), false)
  assert.equal(core.setDur(st, 'w', 45, T), false)            // то же значение
  assert.equal(core.workMin(st), 45)
  core.toggle(st, 0, T)
  assert.equal(core.setDur(st, 'w', 10, T), false)            // пока идёт занятие — нельзя
  assert.equal(core.setDur(st, 'r', 10, T), false)
  core.toggle(st, 0, T + 1000)
  const back = core.restore(JSON.stringify(st))
  assert.equal(back.wk, 45)
  assert.equal(back.rs, 20)
  const bad = JSON.parse(JSON.stringify(st)); bad.wk = 7; bad.rs = 'мусор'
  const b2 = core.restore(JSON.stringify(bad))
  assert.equal(b2.wk, 30)
  assert.equal(b2.rs, 5)
  // занятие на 10 минут: событие раз в 10 минут, на телефон уходит ценность 10 минут, моно считает по 10
  const d = core.newState()
  core.setDur(d, 'w', 10, T)
  core.toggle(d, 1, T)
  assert.equal(core.label(d, core.remaining(d, 1, T + 3 * M)), '7')
  const r = core.process(d, T + 10 * M)
  assert.equal(r.events.length, 1)
  assert.equal(r.events[0].ms, 10 * M)
  assert.equal(d.mono.val, 10)
  // пятиминутная пауза (нажатие на верх розового экрана) тоже берёт длину отдыха
  const g = core.newState()
  core.setDur(g, 'r', 10, T)
  core.toggle(g, 4, T)
  core.startPause(g, T + M)
  assert.equal(core.ovLeftAny(g, T + M), 10 * M)
  assert.equal(core.process(g, T + 11 * M - 1).ovDone, false)
  assert.equal(core.process(g, T + 11 * M).ovDone, true)
})

t('смена длительности занятия закрывает начатую запись очереди (ценности не смешиваются)', () => {
  const st = core.newState()
  st.queue = ['🧬', '🩸', '🤖']
  core.startAuto(st, T)
  core.process(st, T + 30 * M)                                // первое выполнено, идёт второе
  core.stopAll(st, T + 31 * M)
  assert.equal(st.qs !== null, true)
  assert.equal(core.setDur(st, 'w', 10, T + 32 * M), true)
  assert.equal(st.qs, null)
  const qr = st.out.find((e) => e.k === 'qr')
  assert.equal(qr.v, 30)                                      // в записи — ценность, с которой началась очередь
  assert.equal(qr.m, '100')
})

t('❔: очередь её принимает (до 12, на любом месте); пока очередь не дошла до неё, она остаётся ❔; телефону о ❔ ничего не уходит', () => {
  assert.equal(core.RAND, '❔')
  assert.deepEqual(core.cleanQueue(['🏠', '❔', '📖', '❔', 'x']), ['🏠', '❔', '📖', '❔'])
  assert.equal(core.cleanQueue(new Array(20).fill('❔')).length, 12)
  core.setRandom(() => 0.5)
  const st = core.newState()
  st.queue = ['🏠', '❔', '📖', '❔', '🏠', '❔']
  core.startAuto(st, T)
  assert.deepEqual(st.queue, ['🏠', '❔', '📖', '❔', '🏠', '❔'])   // идёт первая 🏠: очередь выглядит так же
  core.process(st, T + 29 * M)
  assert.deepEqual(st.queue, ['🏠', '❔', '📖', '❔', '🏠', '❔'])
  core.setRandom()
})

t('❔ в очереди 🏠 ❔ 📖 ❔ 🏠 ❔: при любом выпадении ❔ не равна 🏠 🤖 и соседям; решается только в свой момент, остальные ❔ ждут', () => {
  const all = ['🧬', '💀', '🩸', '🏠', '🤖', '📖']
  for (const r of [0, 0.2, 0.34, 0.5, 0.67, 0.8, 0.999]) {
    core.setRandom(() => r)
    const st = core.newState()
    st.queue = ['🏠', '❔', '📖', '❔', '🏠', '❔']
    core.startAuto(st, T)
    core.process(st, T + 30 * M)                                    // первая 🏠 закончилась — пошла первая ❔
    const a = st.queue[0]
    assert.equal(['🧬', '💀', '🩸'].includes(a), true)             // не 🏠 (слева), не 📖 (справа), не 🤖 (исключена)
    assert.deepEqual(st.queue.slice(1), ['📖', '❔', '🏠', '❔'])     // остальные ❔ не тронуты, 🏠 убрана
    assert.equal(core.running(st, all.indexOf(a)), true)            // и именно это занятие идёт
    core.process(st, T + 60 * M)                                    // закончилась — пошла 📖
    assert.deepEqual(st.queue, ['📖', '❔', '🏠', '❔'])
    core.process(st, T + 90 * M)                                    // пошла вторая ❔: слева 📖, справа 🏠
    const b = st.queue[0]
    assert.equal(['🧬', '💀', '🩸'].includes(b), true)
    core.process(st, T + 120 * M)                                   // пошла 🏠
    assert.deepEqual(st.queue, ['🏠', '❔'])
    core.process(st, T + 150 * M)                                   // последняя ❔: слева 🏠, справа никого — 📖 🧬 💀 🩸
    const c = st.queue[0]
    assert.equal(['🧬', '💀', '🩸', '📖'].includes(c), true)
    core.process(st, T + 180 * M)
    assert.deepEqual(st.queue, [])
    assert.equal(st.auto, false)
  }
  core.setRandom()
})

t('❔: пример из задачи — 💀 выпал первой: очередь 💀 📖 ❔ 🏠 ❔; 🩸 ❔ 💀 может дать только 📖 или 🧬; последняя ❔ после 🏠 — любая из 📖 🧬 💀 🩸', () => {
  core.setRandom(() => 0.5)                                          // из 🧬 💀 🩸 середина — 💀
  const st = core.newState()
  st.queue = ['🏠', '❔', '📖', '❔', '🏠', '❔']
  core.startAuto(st, T)
  core.process(st, T + 30 * M)
  assert.deepEqual(st.queue, ['💀', '📖', '❔', '🏠', '❔'])
  const seen = {}
  const seenLast = {}
  for (let k = 0; k < 100; k++) {
    core.setRandom(() => k / 100)
    const s2 = core.newState()
    s2.queue = ['🩸', '❔', '💀']
    core.startAuto(s2, T)
    core.process(s2, T + 30 * M)
    seen[s2.queue[0]] = true
    const s3 = core.newState()
    s3.queue = ['🏠', '❔']
    core.startAuto(s3, T)
    core.process(s3, T + 30 * M)
    seenLast[s3.queue[0]] = true
  }
  assert.deepEqual(Object.keys(seen).sort(), ['📖', '🧬'].sort())
  assert.deepEqual(Object.keys(seenLast).sort(), ['🧬', '💀', '🩸', '📖'].sort())   // выпадают все четыре, 🏠 и 🤖 — никогда
  core.setRandom()
})

t('❔: первая в очереди — слева соседа нет (только правый); отдых между занятиями соседей не меняет; ещё не решённая ❔ рядом ничего не запрещает', () => {
  const pick = (queue, r, rf) => {
    core.setRandom(() => r)
    const st = core.newState()
    st.queue = queue
    st.rf = rf || 0
    core.startAuto(st, T)
    return st
  }
  const seen = {}
  for (let k = 0; k < 100; k++) seen[pick(['❔', '📖'], k / 100).queue[0]] = true     // сразу при автостарте: справа 📖, слева никого
  assert.deepEqual(Object.keys(seen).sort(), ['🧬', '💀', '🩸'].sort())
  const gap = {}
  for (let k = 0; k < 100; k++) {                                                    // отдых между 🩸 и ❔: левый сосед всё равно 🩸, правый 📖
    const st = pick(['🩸', '❔', '📖'], k / 100, 1)
    core.process(st, T + 30 * M)                                                    // 🩸 прошла, идёт отдых; ❔ ещё ❔
    assert.deepEqual(st.queue, ['❔', '📖'])
    core.process(st, T + 35 * M)                                                    // отдых кончился — решилась ❔
    gap[st.queue[0]] = true
  }
  assert.deepEqual(Object.keys(gap).sort(), ['🧬', '💀'].sort())                     // не 🩸, не 📖, не 🏠 🤖
  const twin = pick(['🩸', '❔', '❔'], 0.99)                                         // ❔ ❔ подряд: правая ещё не решена и не мешает
  core.process(twin, T + 30 * M)
  assert.equal(twin.queue[0], '📖')                                                  // из 🧬 💀 📖 (🩸 слева) — последняя
  assert.equal(twin.queue[1], '❔')
  core.process(twin, T + 60 * M)                                                     // вторая ❔: слева 📖 (то, что выпало), справа никого
  assert.equal(['🧬', '💀', '🩸'].includes(twin.queue[0]), true)
  core.setRandom()
})

t('❔: левый сосед помнится, если автостарт остановили и запустили снова; новая очередь его сбрасывает; сохранение и перезапуск', () => {
  core.setRandom(() => 0.999)
  const st = core.newState()
  st.queue = ['💀', '❔', '❔']
  core.startAuto(st, T)
  core.process(st, T + 30 * M)                                       // 💀 закрыта, пошла ❔ (слева 💀): последняя из 🧬 🩸 📖 → 📖
  assert.equal(st.prev, '💀')
  assert.deepEqual(st.queue, ['📖', '❔'])
  core.stopAll(st, T + 31 * M)
  assert.deepEqual(st.queue, ['📖', '❔'])                            // очередь осталась как была (🩸 уже решена и стоит первой)
  const back = core.restore(JSON.stringify(st))
  assert.equal(back.prev, '💀')                                      // переживает перезапуск
  assert.deepEqual(back.queue, ['📖', '❔'])
  core.startAuto(back, T + 40 * M)
  core.process(back, T + 70 * M)                                     // 📖 закончилась — левый сосед 📖
  assert.equal(back.prev, '📖')
  assert.equal(back.queue.length, 1)
  assert.equal(['🧬', '💀', '🩸'].includes(back.queue[0]), true)     // 📖 не выпадает
  core.setQueue(back, ['❔'], T + 71 * M)
  assert.equal(back.prev, '')                                        // очередь задана заново — левого соседа нет
  assert.equal(core.restore(JSON.stringify(core.newState())).prev, '')
  core.setRandom()
})

t('❔: запись очереди для телефона — настоящие занятия на местах ❔; ❔, до которой не дошли, в записи нет; отдых и ❔ вместе', () => {
  core.setRandom(() => 0.5)
  const st = core.newState()
  st.queue = ['🏠', '❔', '📖']
  core.startAuto(st, T)
  core.process(st, T + 30 * M)                                       // 🏠 выполнена, ❔ стала 💀
  core.process(st, T + 60 * M)                                       // 💀 выполнена
  core.process(st, T + 90 * M)                                       // 📖 выполнена — очередь кончилась
  const qr = st.out.find((e) => e.k === 'qr')
  assert.equal(qr.q, '🏠💀📖')
  assert.equal(qr.m, '111')
  assert.equal(JSON.stringify(st.out).includes('❔'), false)
  // удалили очередь, не дойдя до ❔: в записи её нет, остальное как есть
  const s2 = core.newState()
  s2.queue = ['🏠', '🩸', '❔']
  s2.rf = 1
  core.startAuto(s2, T)
  core.process(s2, T + 30 * M)                                       // 🏠 выполнена, идёт 🩸
  core.stopAll(s2, T + 31 * M)
  core.setQueue(s2, [], T + 32 * M)
  const q2 = s2.out.find((e) => e.k === 'qr')
  assert.equal(q2.q, '🏠🩸')
  assert.equal(q2.m, '10')
  assert.equal(JSON.stringify(s2.out).includes('❔'), false)
  core.setRandom()
})

t('❔ и отдых: ❔ после отдыха решается в момент его конца; длительность ❔ — полный промежуток (будильники), как у занятия', () => {
  core.setRandom(() => 0)
  const st = core.newState()
  st.queue = ['🩸', '❔', '📖']
  st.rf = 1
  core.startAuto(st, T)
  assert.deepEqual(core.nextDue(st).map((d) => d.t), [T + 30 * M, T + 35 * M, T + 65 * M, T + 70 * M, T + 100 * M])   // 🩸 30, отдых 5, ❔ 30, отдых 5, 📖 30
  core.process(st, T + 30 * M)                                        // 🩸 закончилась, пошёл отдых
  assert.equal(core.overlayKind(st), 'g')
  assert.deepEqual(core.ovTop(st), ['❔', '📖'])                        // ❔ ждёт
  core.process(st, T + 35 * M)                                        // отдых кончился — ❔ решилась (слева 🩸, справа 📖): первая из 🧬 💀
  assert.equal(st.queue[0], '🧬')
  assert.equal(core.running(st, 0), true)
  core.setRandom()
})

if (bad) { console.log('\nПровалено: ' + bad); process.exit(1) }
console.log('\nВсе проверки ядра пройдены: ' + n)
