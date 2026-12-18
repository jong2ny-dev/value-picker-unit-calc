/* ============================================================
   가성비 단가 계산기 — app.js
   의존성 없음(바닐라 JS). 데이터는 이 브라우저에만 저장됨.
   ============================================================ */
(function () {
  'use strict';

  var MAX_ROWS = 4;
  var STORAGE_KEY = 'value-picker-unit-calc/v1';

  /* ---------- 단위 정의 ----------
     family: mass(질량) / volume(부피) / count(개수)
     conv  : 기본 단위(g, ml, 1개)로 바꾸는 배수
     per   : 단가 표시 기준 (질량·부피는 100당, 개수는 1당) */
  var UNITS = {
    g:  { family: 'mass',   conv: 1,    per: 100, label: 'g',  name: 'g (그램)' },
    kg: { family: 'mass',   conv: 1000, per: 100, label: 'kg', name: 'kg (킬로그램)' },
    ml: { family: 'volume', conv: 1,    per: 100, label: 'ml', name: 'ml (밀리리터)' },
    L:  { family: 'volume', conv: 1000, per: 100, label: 'L',  name: 'L (리터)' },
    '개': { family: 'count', conv: 1, per: 1, label: '개', name: '개' },
    '매': { family: 'count', conv: 1, per: 1, label: '매', name: '매' },
    '장': { family: 'count', conv: 1, per: 1, label: '장', name: '장' },
    '롤': { family: 'count', conv: 1, per: 1, label: '롤', name: '롤' },
    '포': { family: 'count', conv: 1, per: 1, label: '포', name: '포' },
    '캔': { family: 'count', conv: 1, per: 1, label: '캔', name: '캔' },
    '봉': { family: 'count', conv: 1, per: 1, label: '봉', name: '봉' }
  };
  var UNIT_ORDER = ['g', 'kg', 'ml', 'L', '개', '매', '장', '롤', '포', '캔', '봉'];
  var FAMILY_LABEL = { mass: '질량', volume: '부피', count: '개수' };
  var FAMILY_ICON = { mass: '⚖️', volume: '💧', count: '🔢' };

  /* ---------- 빠른 예시 ---------- */
  var PRESETS = {
    water: {
      label: '생수 비교',
      rows: [
        { name: '마트 생수 2L × 6입', price: 4980, amount: 2, unit: 'L', pack: 6 },
        { name: '생수 500ml × 20입', price: 4200, amount: 500, unit: 'ml', pack: 20 },
        { name: '대용량 생수 2L × 12입', price: 9400, amount: 2, unit: 'L', pack: 12 },
        { name: '편의점 생수 500ml × 6입', price: 2400, amount: 500, unit: 'ml', pack: 6 }
      ]
    },
    tissue: {
      label: '휴지 비교',
      rows: [
        { name: '3겹 화장지 30롤', price: 15900, amount: 30, unit: '롤', pack: 1 },
        { name: '3겹 화장지 40롤', price: 19900, amount: 40, unit: '롤', pack: 1 },
        { name: '3겹 화장지 30롤 (특가)', price: 12900, amount: 30, unit: '롤', pack: 1 },
        { name: '3겹 화장지 50롤', price: 21000, amount: 50, unit: '롤', pack: 1 }
      ]
    },
    protein: {
      label: '단백질 비교',
      rows: [
        { name: 'WPC 프로틴 2kg', price: 54900, amount: 2, unit: 'kg', pack: 1 },
        { name: 'ISP 프로틴 1kg', price: 31900, amount: 1, unit: 'kg', pack: 1 },
        { name: '분리유청 프로틴 1kg', price: 39900, amount: 1, unit: 'kg', pack: 1 },
        { name: '식물성 프로틴 1.5kg', price: 42000, amount: 1.5, unit: 'kg', pack: 1 }
      ]
    }
  };

  /* ---------- 상태 ---------- */
  var rows = [];
  var rowSeq = 0;
  var activePreset = null;

  var $cards = document.getElementById('cards');
  var $addBtn = document.getElementById('addBtn');
  var $clearBtn = document.getElementById('clearBtn');
  var $copyBtn = document.getElementById('copyBtn');
  var $summaryBody = document.getElementById('summaryBody');
  var $toast = document.getElementById('toast');
  var toastTimer = null;

  /* ---------- 유틸 ---------- */
  function uid() { rowSeq += 1; return 'r' + rowSeq; }

  function makeRow(data) {
    data = data || {};
    return {
      id: uid(),
      name: data.name != null ? String(data.name) : '',
      price: data.price != null ? String(data.price) : '',
      amount: data.amount != null ? String(data.amount) : '',
      unit: UNITS[data.unit] ? data.unit : 'L',
      pack: data.pack != null ? String(data.pack) : '1',
      el: null
    };
  }

  function toNum(v) {
    if (v == null) return NaN;
    var s = String(v).replace(/,/g, '').trim();
    if (s === '') return NaN;
    return Number(s);
  }

  function round1(n) { return Math.round(n * 10) / 10; }
  function round2(n) { return Math.round(n * 100) / 100; }

  function trimNum(n) {
    // 최대 소수 2자리, 불필요한 0 제거 + 천단위 콤마
    var r = round2(n);
    return r.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }

  // 단가 표시용: 100 이상은 정수, 10 이상은 소수 1자리, 그 미만은 소수 2자리
  function fmtUnitValue(v) {
    if (v >= 100) return Math.round(v).toLocaleString('ko-KR');
    if (v >= 10) return round1(v).toLocaleString('ko-KR', { maximumFractionDigits: 1 });
    return round2(v).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }

  // 두 단가의 차이(원) 표시: 기준 단가 크기에 맞춰 반올림
  function fmtDiffWon(absDiff, baseUnitPrice) {
    if (baseUnitPrice >= 100) return Math.round(absDiff).toLocaleString('ko-KR') + '원';
    if (baseUnitPrice >= 10) return round1(absDiff).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + '원';
    return round2(absDiff).toLocaleString('ko-KR', { maximumFractionDigits: 2 }) + '원';
  }

  function fmtPrice(v) {
    return Math.round(v).toLocaleString('ko-KR') + '원';
  }

  function unitBasisLabel(familyKey, unit) {
    if (familyKey === 'mass') return '100g당';
    if (familyKey === 'volume') return '100ml당';
    return '1' + unit + '당';
  }

  /* ---------- 계산 ---------- */
  function evaluate(row) {
    var price = toNum(row.price);
    var amount = toNum(row.amount);
    var pack = toNum(row.pack);
    if (!(price > 0) || !(amount > 0) || !(pack > 0)) return null;
    var u = UNITS[row.unit];
    if (!u) return null;
    var totalBase = amount * u.conv * pack; // g / ml / 개
    if (!(totalBase > 0)) return null;
    var unitPrice = (price / totalBase) * u.per; // 100g당 · 100ml당 · 1개당
    return {
      price: price,
      amount: amount,
      pack: pack,
      unit: row.unit,
      family: u.family,
      totalBase: totalBase,
      unitPrice: unitPrice
    };
  }

  function conversionText(row, ev) {
    if (!ev) return '';
    var u = UNITS[row.unit];
    if (ev.family === 'mass') {
      if (ev.totalBase >= 1000) return '총 ' + trimNum(ev.totalBase / 1000) + ' kg (' + trimNum(ev.totalBase) + ' g)';
      return '총 ' + trimNum(ev.totalBase) + ' g';
    }
    if (ev.family === 'volume') {
      if (ev.totalBase >= 1000) return '총 ' + trimNum(ev.totalBase / 1000) + ' L (' + trimNum(ev.totalBase) + ' ml)';
      return '총 ' + trimNum(ev.totalBase) + ' ml';
    }
    var s = '총 ' + trimNum(ev.totalBase) + u.label;
    if (ev.pack > 1) s += ' (' + trimNum(ev.amount) + u.label + ' × ' + trimNum(ev.pack) + '입)';
    return s;
  }

  function analyze() {
    var items = [];
    rows.forEach(function (row, i) {
      var ev = evaluate(row);
      if (!ev) return;
      var name = (row.name || '').trim() || ('상품 ' + (i + 1));
      items.push({ row: row, rowIndex: i, name: name, ev: ev });
    });

    var families = [];
    var groups = {};
    items.forEach(function (it) {
      var f = it.ev.family;
      if (!groups[f]) { groups[f] = []; families.push(f); }
      groups[f].push(it);
    });

    var result = { families: families, groups: groups, byRowId: {}, totalValid: items.length };
    var famOrder = ['mass', 'volume', 'count'];
    families.sort(function (a, b) { return famOrder.indexOf(a) - famOrder.indexOf(b); });

    families.forEach(function (f) {
      var list = groups[f];
      list.sort(function (a, b) {
        if (a.ev.unitPrice !== b.ev.unitPrice) return a.ev.unitPrice - b.ev.unitPrice;
        return a.rowIndex - b.rowIndex;
      });
      // 공동 1위 허용
      var min = list[0].ev.unitPrice;
      var winners = list.filter(function (it) { return Math.abs(it.ev.unitPrice - min) < 0.000001; });
      var winUnit = f === 'count' ? list[0].ev.unit : null;
      var unitsInFamily = {};
      list.forEach(function (it) { unitsInFamily[it.ev.unit] = true; });
      var mixedCountUnits = f === 'count' && Object.keys(unitsInFamily).length > 1;

      list.forEach(function (it) {
        var isTop = Math.abs(it.ev.unitPrice - min) < 0.000001;
        result.byRowId[it.row.id] = {
          family: f,
          isTop: isTop,
          min: min,
          unitPrice: it.ev.unitPrice,
          diffWon: it.ev.unitPrice - min,
          diffPct: min > 0 ? ((it.ev.unitPrice - min) / min) * 100 : 0,
          basisLabel: unitBasisLabel(f, it.ev.unit),
          mixedCountUnits: mixedCountUnits
        };
      });
      groups[f] = { list: list, winners: winners, min: min, mixedCountUnits: mixedCountUnits, countUnit: winUnit };
    });

    return result;
  }

  /* ---------- 카드 렌더 ---------- */
  function buildCard(row, idx, total) {
    var card = document.createElement('article');
    card.className = 'card';
    card.dataset.id = row.id;

    var top = document.createElement('div');
    top.className = 'card-top';

    var num = document.createElement('span');
    num.className = 'num';
    num.textContent = String(idx + 1);
    top.appendChild(num);

    var nameInput = document.createElement('input');
    nameInput.className = 'name';
    nameInput.type = 'text';
    nameInput.maxLength = 40;
    nameInput.placeholder = '상품명 (예: 생수 2L×6입)';
    nameInput.setAttribute('aria-label', (idx + 1) + '번 상품명');
    nameInput.value = row.name;
    top.appendChild(nameInput);

    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove';
    remove.setAttribute('aria-label', (idx + 1) + '번 상품 삭제');
    remove.title = '상품 삭제';
    remove.textContent = '✕';
    top.appendChild(remove);
    card.appendChild(top);

    var fields = document.createElement('div');
    fields.className = 'fields';

    // 가격
    var fPrice = document.createElement('label');
    fPrice.className = 'field price';
    var sPrice = document.createElement('span');
    sPrice.textContent = '가격';
    var wPrice = document.createElement('div');
    wPrice.className = 'input-wrap';
    var priceInput = document.createElement('input');
    priceInput.type = 'number';
    priceInput.inputMode = 'decimal';
    priceInput.min = '0';
    priceInput.step = 'any';
    priceInput.placeholder = '0';
    priceInput.setAttribute('aria-label', (idx + 1) + '번 상품 가격 (원)');
    priceInput.value = row.price;
    var priceWon = document.createElement('b');
    priceWon.textContent = '원';
    wPrice.appendChild(priceInput);
    wPrice.appendChild(priceWon);
    fPrice.appendChild(sPrice);
    fPrice.appendChild(wPrice);
    fields.appendChild(fPrice);

    // 용량·수량 + 단위
    var fQty = document.createElement('label');
    fQty.className = 'field qty';
    var sQty = document.createElement('span');
    sQty.textContent = '용량·수량';
    var wQty = document.createElement('div');
    wQty.className = 'input-wrap';
    var amountInput = document.createElement('input');
    amountInput.type = 'number';
    amountInput.inputMode = 'decimal';
    amountInput.min = '0';
    amountInput.step = 'any';
    amountInput.placeholder = '0';
    amountInput.setAttribute('aria-label', (idx + 1) + '번 상품 용량 또는 수량');
    amountInput.value = row.amount;
    var unitSelect = document.createElement('select');
    unitSelect.setAttribute('aria-label', (idx + 1) + '번 상품 단위');
    UNIT_ORDER.forEach(function (u) {
      var opt = document.createElement('option');
      opt.value = u;
      opt.textContent = u;
      if (u === row.unit) opt.selected = true;
      unitSelect.appendChild(opt);
    });
    wQty.appendChild(amountInput);
    wQty.appendChild(unitSelect);
    fQty.appendChild(sQty);
    fQty.appendChild(wQty);
    fields.appendChild(fQty);

    // 묶음 수
    var fPack = document.createElement('label');
    fPack.className = 'field pack';
    var sPack = document.createElement('span');
    sPack.textContent = '묶음(팩) 수';
    var wPack = document.createElement('div');
    wPack.className = 'input-wrap';
    var xMark = document.createElement('b');
    xMark.textContent = '×';
    var packInput = document.createElement('input');
    packInput.type = 'number';
    packInput.inputMode = 'numeric';
    packInput.min = '1';
    packInput.step = '1';
    packInput.placeholder = '1';
    packInput.setAttribute('aria-label', (idx + 1) + '번 상품 묶음 수');
    packInput.value = row.pack;
    var packUnit = document.createElement('b');
    packUnit.textContent = '개입';
    wPack.appendChild(xMark);
    wPack.appendChild(packInput);
    wPack.appendChild(packUnit);
    fPack.appendChild(sPack);
    fPack.appendChild(wPack);
    fields.appendChild(fPack);

    card.appendChild(fields);

    var conv = document.createElement('div');
    conv.className = 'conv';
    card.appendChild(conv);

    var resRow = document.createElement('div');
    resRow.className = 'result-row';
    var unitPriceEl = document.createElement('div');
    unitPriceEl.className = 'unitprice';
    var badgeEl = document.createElement('span');
    badgeEl.className = 'badge muted';
    resRow.appendChild(unitPriceEl);
    resRow.appendChild(badgeEl);
    card.appendChild(resRow);

    row.el = {
      card: card, num: num, name: nameInput, remove: remove,
      price: priceInput, amount: amountInput, unit: unitSelect, pack: packInput,
      conv: conv, unitPrice: unitPriceEl, badge: badgeEl
    };

    // 이벤트: 입력 즉시 재계산
    function onEdit() {
      row.name = nameInput.value;
      row.price = priceInput.value;
      row.amount = amountInput.value;
      row.unit = unitSelect.value;
      row.pack = packInput.value;
      activePreset = null;
      updatePresetButtons();
      saveState();
      recalc();
    }
    [nameInput, priceInput, amountInput, unitSelect, packInput].forEach(function (el) {
      el.addEventListener('input', onEdit);
      el.addEventListener('change', onEdit);
    });

    // 묶음 수가 비면 1로 간주하도록 blur 보정
    packInput.addEventListener('blur', function () {
      if (packInput.value.trim() === '') { packInput.value = '1'; onEdit(); }
    });
    // 가격 입력 후 표시용 콤마는 계산에는 영향 없음(숫자 input는 그대로 유지)

    remove.addEventListener('click', function () {
      removeRow(row.id);
    });

    return card;
  }

  function renderRows(focusId) {
    $cards.innerHTML = '';
    rows.forEach(function (row, i) {
      var card = buildCard(row, i, rows.length);
      $cards.appendChild(card);
    });
    updateChrome();
    recalc();
    if (focusId) {
      var target = rows.filter(function (r) { return r.id === focusId; })[0];
      if (target && target.el) {
        target.el.name.focus({ preventScroll: true });
        try { target.el.card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
      }
    }
  }

  function updateChrome() {
    // 행이 2개 이상일 때만 삭제 버튼 표시
    rows.forEach(function (row) {
      if (row.el) row.el.remove.hidden = rows.length <= 2;
    });
    $addBtn.disabled = rows.length >= MAX_ROWS;
    $addBtn.setAttribute('aria-disabled', rows.length >= MAX_ROWS ? 'true' : 'false');
    $addBtn.innerHTML = rows.length >= MAX_ROWS
      ? '<span aria-hidden="true">✓</span> 최대 4개까지'
      : '<span aria-hidden="true">＋</span> 상품 추가';
  }

  /* ---------- 결과 갱신 ---------- */
  function recalc() {
    var analysis = analyze();

    // 카드별 표시 갱신
    rows.forEach(function (row, i) {
      if (!row.el) return;
      var ev = evaluate(row);
      var info = analysis.byRowId[row.id];
      var el = row.el;

      if (!ev) {
        el.card.classList.remove('is-winner');
        if (el.conv) el.conv.textContent = '';
        el.unitPrice.className = 'unitprice empty';
        el.unitPrice.innerHTML = '<strong>가격·용량을 입력하면 단가가 계산돼요</strong>';
        el.badge.className = 'badge muted';
        el.badge.textContent = '입력 대기';
        return;
      }

      el.conv.textContent = conversionText(row, ev);
      el.unitPrice.className = 'unitprice';
      el.unitPrice.innerHTML = '';
      var small = document.createElement('small');
      small.textContent = info.basisLabel;
      var strong = document.createElement('strong');
      strong.textContent = fmtUnitValue(info.unitPrice) + '원';
      el.unitPrice.appendChild(small);
      el.unitPrice.appendChild(strong);

      if (info.isTop) {
        el.card.classList.add('is-winner');
        el.badge.className = 'badge win';
        el.badge.textContent = '🏆 최저가 1위';
        el.badge.setAttribute('aria-label', '최저가 1위');
      } else {
        el.card.classList.remove('is-winner');
        el.badge.className = 'badge diff';
        var pct = info.diffPct >= 0 ? '+' : '';
        el.badge.textContent = '1위보다 ' + pct + info.diffPct.toFixed(1) + '% · +' + fmtDiffWon(Math.abs(info.diffWon), info.min);
      }
    });

    renderSummary(analysis);
  }

  function renderSummary(analysis) {
    $summaryBody.innerHTML = '';

    if (analysis.totalValid === 0) {
      var empty = document.createElement('div');
      empty.className = 'summary-empty';
      empty.innerHTML = '<span class="big" aria-hidden="true">🏆</span>가격과 용량을 입력하면<br>여기에 최저가 1위와 차이가 나타나요.';
      $summaryBody.appendChild(empty);
      return;
    }

    analysis.families.forEach(function (f) {
      var g = analysis.groups[f];
      var list = g.list;
      var top = list[0];
      var basis = unitBasisLabel(f, top.ev.unit);
      var groupEl = document.createElement('div');
      groupEl.className = 'group';

      var title = document.createElement('div');
      title.className = 'group-title';
      title.innerHTML = '<span aria-hidden="true">' + FAMILY_ICON[f] + '</span> ' + FAMILY_LABEL[f] + ' 비교';
      var pill = document.createElement('span');
      pill.className = 'pill';
      pill.textContent = basis + ' 기준';
      title.appendChild(pill);
      groupEl.appendChild(title);

      if (analysis.families.length > 1 && f === analysis.families[0]) {
        var note0 = document.createElement('div');
        note0.className = 'mixed-note';
        note0.textContent = '단위 계열이 다른 상품은 따로 묶어서 비교했어요. (질량 / 부피 / 개수)';
        groupEl.appendChild(note0);
      } else if (analysis.families.length > 1) {
        var note0b = document.createElement('div');
        note0b.className = 'mixed-note';
        note0b.textContent = '단위 계열이 다른 상품은 따로 묶어서 비교했어요.';
        groupEl.appendChild(note0b);
      }
      if (g.mixedCountUnits) {
        var noteC = document.createElement('div');
        noteC.className = 'mixed-note';
        noteC.textContent = '개수 단위가 섞여 있어요(예: 매 vs 롤). 1개 기준으로 환산한 참고용 비교입니다.';
        groupEl.appendChild(noteC);
      }

      // 우승 카드
      var wc = document.createElement('div');
      wc.className = 'winner-card';
      var crown = document.createElement('div');
      crown.className = 'winner-crown';
      crown.textContent = g.winners.length > 1 ? '🏆' : '🏆';
      crown.setAttribute('aria-hidden', 'true');
      var info = document.createElement('div');
      info.className = 'winner-info';
      var kicker = document.createElement('div');
      kicker.className = 'winner-kicker';
      kicker.textContent = g.winners.length > 1 ? '공동 최저가 1위' : '최저가 1위';
      var wname = document.createElement('div');
      wname.className = 'winner-name';
      wname.textContent = top.name;
      var wsub = document.createElement('div');
      wsub.className = 'winner-sub';
      wsub.textContent = conversionText(top.row, top.ev) + ' · ' + fmtPrice(top.ev.price);
      info.appendChild(kicker);
      info.appendChild(wname);
      info.appendChild(wsub);
      var wp = document.createElement('div');
      wp.className = 'winner-price';
      var wps = document.createElement('small');
      wps.textContent = basis.replace('당', '');
      var wpv = document.createElement('strong');
      wpv.textContent = fmtUnitValue(top.ev.unitPrice) + '원';
      wp.appendChild(wps);
      wp.appendChild(wpv);
      wc.appendChild(crown);
      wc.appendChild(info);
      wc.appendChild(wp);
      groupEl.appendChild(wc);

      // 순위 목록
      if (list.length > 1) {
        var ol = document.createElement('ol');
        ol.className = 'rank';
        list.forEach(function (it, idx) {
          var li = document.createElement('li');
          if (it.ev.unitPrice - g.min < 0.000001) li.className = 'is-top';
          var no = document.createElement('span');
          no.className = 'rank-no';
          no.textContent = String(idx + 1);
          var main = document.createElement('div');
          main.className = 'r-main';
          var nm = document.createElement('span');
          nm.className = 'r-name';
          nm.textContent = it.name;
          var sb = document.createElement('span');
          sb.className = 'r-sub';
          sb.textContent = conversionText(it.row, it.ev) + ' · ' + fmtPrice(it.ev.price);
          main.appendChild(nm);
          main.appendChild(sb);
          var val = document.createElement('div');
          val.className = 'r-val';
          var vb = document.createElement('b');
          vb.textContent = fmtUnitValue(it.ev.unitPrice) + '원';
          var vs = document.createElement('small');
          if (Math.abs(it.ev.unitPrice - g.min) < 0.000001) {
            vs.textContent = '최저가';
          } else {
            var dPct = ((it.ev.unitPrice - g.min) / g.min) * 100;
            vs.textContent = '+' + dPct.toFixed(1) + '% · +' + fmtDiffWon(it.ev.unitPrice - g.min, g.min);
          }
          val.appendChild(vb);
          val.appendChild(vs);
          li.appendChild(no);
          li.appendChild(main);
          li.appendChild(val);
          ol.appendChild(li);
        });
        groupEl.appendChild(ol);
      }

      $summaryBody.appendChild(groupEl);
    });
  }

  /* ---------- 복사용 텍스트 ---------- */
  function buildCopyText() {
    var analysis = analyze();
    if (analysis.totalValid === 0) return '';
    var lines = ['🏆 가성비 단가 비교 결과'];
    analysis.families.forEach(function (f) {
      var g = analysis.groups[f];
      var basis = unitBasisLabel(f, g.list[0].ev.unit);
      if (analysis.families.length > 1) lines.push('', '[' + FAMILY_LABEL[f] + ' 비교 · ' + basis + ']');
      g.list.forEach(function (it, idx) {
        var rowBasis = unitBasisLabel(f, it.ev.unit).replace('당', '');
        var line = (idx + 1) + '위 ' + (g.winners.indexOf(it) >= 0 ? '🏆 ' : '') + it.name + ' — ' + rowBasis + ' ' + fmtUnitValue(it.ev.unitPrice) + '원';
        if (Math.abs(it.ev.unitPrice - g.min) >= 0.000001) {
          var dPct = ((it.ev.unitPrice - g.min) / g.min) * 100;
          line += ' (+' + dPct.toFixed(1) + '% · +' + fmtDiffWon(it.ev.unitPrice - g.min, g.min) + ')';
        }
        lines.push(line);
      });
    });
    lines.push('', '— 가성비 단가 계산기');
    return lines.join('\n');
  }

  function copyResult() {
    var text = buildCopyText();
    if (!text) {
      showToast('먼저 상품 가격과 용량을 입력해 주세요');
      return;
    }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) showToast('비교 결과를 복사했어요 📋');
        else showToast('복사에 실패했어요. 결과를 길게 눌러 복사해 주세요');
      } catch (e) {
        showToast('복사에 실패했어요. 결과를 길게 눌러 복사해 주세요');
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('비교 결과를 복사했어요 📋');
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  function showToast(msg) {
    if (!msg) return;
    $toast.textContent = msg;
    $toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $toast.classList.remove('show'); }, 2200);
  }

  /* ---------- 행 추가/삭제 ---------- */
  function addRow() {
    if (rows.length >= MAX_ROWS) { showToast('최대 4개까지 비교할 수 있어요'); return; }
    var row = makeRow({ unit: rows.length ? rows[rows.length - 1].unit : 'L', pack: '1' });
    rows.push(row);
    activePreset = null;
    updatePresetButtons();
    saveState();
    renderRows(row.id);
  }

  function removeRow(id) {
    if (rows.length <= 2) return;
    rows = rows.filter(function (r) { return r.id !== id; });
    activePreset = null;
    updatePresetButtons();
    saveState();
    renderRows();
  }

  function loadPreset(key) {
    var p = PRESETS[key];
    if (!p) return;
    rows = p.rows.map(function (d) { return makeRow(d); });
    activePreset = key;
    updatePresetButtons();
    saveState();
    renderRows();
    showToast('“' + p.label + '” 예시를 불러왔어요');
    try {
      var target = document.getElementById('cards');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {}
  }

  function clearAll() {
    rows = [makeRow({ unit: 'L', pack: '1' }), makeRow({ unit: 'L', pack: '1' })];
    activePreset = null;
    updatePresetButtons();
    saveState();
    renderRows();
    var first = rows[0];
    if (first && first.el) first.el.name.focus({ preventScroll: true });
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  }

  function updatePresetButtons() {
    var chips = document.querySelectorAll('.chip[data-preset]');
    Array.prototype.forEach.call(chips, function (c) {
      if (c.dataset.preset === activePreset) c.setAttribute('aria-pressed', 'true');
      else c.setAttribute('aria-pressed', 'false');
    });
  }

  /* ---------- 저장/복원 ---------- */
  function saveState() {
    try {
      var data = rows.map(function (r) {
        return { name: r.name, price: r.price, amount: r.amount, unit: r.unit, pack: r.pack };
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ rows: data, preset: activePreset }));
    } catch (e) { /* 저장 불가 환경 무시 */ }
  }

  function restoreState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.rows) || parsed.rows.length < 2) return false;
      var restored = parsed.rows.slice(0, MAX_ROWS).map(function (d) { return makeRow(d); });
      while (restored.length < 2) restored.push(makeRow({ unit: 'L', pack: '1' }));
      rows = restored;
      activePreset = parsed.preset && PRESETS[parsed.preset] ? parsed.preset : null;
      return true;
    } catch (e) { return false; }
  }

  /* ---------- 초기화 ---------- */
  function init() {
    var restored = restoreState();
    if (!restored) {
      // 첫 방문: 생수 예시로 바로 결과를 보여줌
      rows = PRESETS.water.rows.map(function (d) { return makeRow(d); });
      activePreset = 'water';
    }
    updatePresetButtons();
    renderRows();

    $addBtn.addEventListener('click', addRow);
    $clearBtn.addEventListener('click', clearAll);
    $copyBtn.addEventListener('click', copyResult);

    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-preset]'), function (c) {
      c.addEventListener('click', function () { loadPreset(c.dataset.preset); });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
