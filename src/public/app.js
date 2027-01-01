const I18N = {
  ru: {
    lobbyTitle: 'Локальная сессия МАК',
    disclaimer: 'Инструмент для ассоциативного обсуждения. Не является диагностикой, терапией или предсказанием.',
    hostStartTitle: 'Ведущий: создать комнату',
    techniqueLabel: 'Техника',
    deckLabel: 'Колода изображений',
    promptLabel: 'Открытый вопрос',
    createRoom: 'Создать комнату',
    guestJoinTitle: 'Клиент: вход по приглашению',
    inviteInputLabel: 'Приглашение (roomId#token)',
    aliasLabel: 'Псевдоним (необязательно)',
    consentLabel: 'Добровольно соглашаюсь на участие, знаю о праве отказаться и уйти.',
    join: 'Войти',
    promptHeading: 'Вопрос',
    openPickHeading: 'Открытый выбор',
    placeOpen: 'Разместить',
    privateActionsHeading: 'Личный пул',
    drawClosed: 'Выбрать вслепую',
    privateHistoryHint: 'Личный выбор и возврат карт не отменяются через Undo/Redo.',
    privateNotice: 'Выбор идёт из независимого личного пула; совпадения карт возможны.',
    privateHeading: 'Личный слой (только мне)',
    summaryHeading: 'Общий итог',
    saveSummary: 'Сохранить итог',
    localNotesHeading: 'Мои заметки (только в памяти вкладки)',
    reveal: 'Показать психологу',
    skip: 'Пропустить',
    viewImage: 'Увеличить',
    closeModal: 'Закрыть',
    leave: 'Покинуть комнату',
    pause: 'Пауза',
    resume: 'Продолжить',
    phasePaused: 'Комната на паузе.',
    phaseActive: 'Комната активна.',
    end: 'Завершить',
    copy: 'Копировать',
    rotate: 'Новый код',
    approve: 'Подтвердить',
    reject: 'Отклонить',
    pendingJoin: 'Ожидает подтверждения',
    rejectedJoin: 'Вход отклонён ведущим.',
    consentErr: 'Необходимо отметить добровольное согласие.',
    confirmClose: 'Завершить комнату? Временное состояние будет очищено.',
    closedNotice: 'Сессия завершена. Временное состояние очищено.',
    deckNames: {
      life: 'Жизненные сюжеты',
      abstract: 'Абстрактные образы',
      resources: 'Ресурсы и опоры',
      words: 'Нейтральные слова',
      museum_horizons: 'Музейные горизонты (CC0)'
    },
    err_forbidden_owner: 'Нельзя изменять чужой объект.',
    err_room_paused: 'Комната на паузе; действия с доской временно недоступны.',
    err_reveal_cannot_be_undone: 'Добровольное раскрытие нельзя отменить через отмену.',
    err_conflict_modified_by_other: 'Объект уже изменён другим участником; отмена не выполнена.',
    err_conflict_undo_forbidden: 'Нельзя отменить действие другого участника.',
    err_conflict_redo: 'Невозможно повторить действие: состояние стола изменилось.',
    err_nothing_to_undo: 'Нет доступных действий для отмены.',
    err_nothing_to_redo: 'Нет доступных действий для повтора.',
    err_revision_conflict: 'Порядок изменений обновился; повторите действие.'
  },
  en: {
    lobbyTitle: 'Local MAC Session',
    disclaimer: 'Tool for associative reflection. Not a diagnosis, therapy, or prediction.',
    hostStartTitle: 'Host: create room',
    techniqueLabel: 'Technique',
    deckLabel: 'Image deck',
    promptLabel: 'Open prompt',
    createRoom: 'Create room',
    guestJoinTitle: 'Client: join with invite',
    inviteInputLabel: 'Invite (roomId#token)',
    aliasLabel: 'Alias (optional)',
    consentLabel: 'I voluntarily consent to participate and know I can decline or leave.',
    join: 'Join',
    promptHeading: 'Prompt',
    openPickHeading: 'Open selection',
    placeOpen: 'Place card',
    privateActionsHeading: 'Private pool',
    drawClosed: 'Draw face-down',
    privateHistoryHint: 'Private draws and returns are not part of Undo/Redo.',
    privateNotice: 'Draws come from an independent private pool; matching cards are possible.',
    privateHeading: 'Private layer (only me)',
    summaryHeading: 'Shared summary',
    saveSummary: 'Save summary',
    localNotesHeading: 'My notes (tab memory only)',
    reveal: 'Share with host',
    skip: 'Skip',
    viewImage: 'View image',
    closeModal: 'Close',
    leave: 'Leave room',
    pause: 'Pause',
    resume: 'Resume',
    phasePaused: 'Room paused.',
    phaseActive: 'Room active.',
    end: 'End',
    copy: 'Copy',
    rotate: 'New code',
    approve: 'Approve',
    reject: 'Reject',
    pendingJoin: 'Pending host approval',
    rejectedJoin: 'Entry declined by host.',
    consentErr: 'Voluntary consent is required.',
    confirmClose: 'End room? Ephemeral state will be cleared.',
    closedNotice: 'Session ended. Ephemeral state cleared.',
    deckNames: {
      life: 'Life Scenes',
      abstract: 'Abstract Forms',
      resources: 'Resources & Supports',
      words: 'Neutral Words',
      museum_horizons: 'Museum Horizons (CC0)'
    },
    err_forbidden_owner: 'Cannot modify another participant’s object.',
    err_room_paused: 'Room is paused; board actions are temporarily unavailable.',
    err_reveal_cannot_be_undone: 'Voluntary reveal cannot be undone.',
    err_conflict_modified_by_other: 'Object was modified by another participant; undo skipped.',
    err_conflict_undo_forbidden: 'Cannot undo another participant’s action.',
    err_conflict_redo: 'Cannot redo action because the board state changed.',
    err_nothing_to_undo: 'No actions available to undo.',
    err_nothing_to_redo: 'No actions available to redo.',
    err_revision_conflict: 'Board state updated; please retry.'
  }
};

const state = {
  locale: 'ru',
  role: null,
  roomId: null,
  catalog: null,
  snapshot: null,
  selectedCardId: null,
  userDeckOverride: null,
  initializedRoomDeck: null,
  modalReturnFocus: null,
  eventSource: null,
  pollTimer: null,
  dragging: null
};

const $ = (id) => document.getElementById(id);

function localizedDeckTitle(deckId, fallback) {
  return I18N[state.locale]?.deckNames?.[deckId] || fallback?.[state.locale] || deckId;
}

function getCardCaption(item) {
  if (item.captionLabel && typeof item.captionLabel === 'object') {
    return item.captionLabel[state.locale] || item.captionLabel.ru || item.captionLabel.en || '';
  }
  if (typeof item.captionLabel === 'string' && item.captionLabel) {
    return item.captionLabel;
  }
  return item.text || item.alt || '';
}

function appendCardVisual(container, item) {
  if (item.src && typeof item.src === 'string' && item.src.startsWith('/assets/decks/')) {
    const img = document.createElement('img');
    img.src = item.src;
    img.alt = item.alt || '';
    img.style.width = '100%';
    img.style.height = 'auto';
    img.style.display = 'block';
    img.style.borderRadius = '4px';
    container.appendChild(img);
    return;
  }
  if (item.svg && typeof item.svg === 'string') {
    const wrap = document.createElement('div');
    wrap.innerHTML = item.svg;
    const svgEl = wrap.querySelector('svg');
    if (svgEl) {
      svgEl.setAttribute('role', 'img');
      svgEl.setAttribute('aria-label', item.alt || '');
      container.appendChild(svgEl);
    }
  }
}

function openLightbox(item, captionText, triggerEl) {
  const modal = $('lightboxModal');
  const media = $('lightboxMedia');
  media.innerHTML = '';
  if (item.src && typeof item.src === 'string' && item.src.startsWith('/assets/decks/')) {
    const img = document.createElement('img');
    img.src = item.src;
    img.alt = item.alt || '';
    img.style.maxWidth = '80vw';
    img.style.maxHeight = '70vh';
    img.style.objectFit = 'contain';
    media.appendChild(img);
  } else if (item.svg) {
    appendCardVisual(media, item);
  } else {
    const txt = document.createElement('div');
    txt.textContent = item.text || item.alt || '';
    media.appendChild(txt);
  }
  $('lightboxCaption').textContent = captionText;
  $('lightboxCloseBtn').textContent = I18N[state.locale].closeModal;
  state.modalReturnFocus = triggerEl || document.activeElement;
  modal.hidden = false;
  $('lightboxCloseBtn').focus();
}

function closeLightbox() {
  const modal = $('lightboxModal');
  if (modal.hidden) return;
  modal.hidden = true;
  $('lightboxMedia').innerHTML = '';
  const target = state.modalReturnFocus;
  state.modalReturnFocus = null;
  if (target && typeof target.focus === 'function') {
    target.focus();
  }
}

$('lightboxCloseBtn').onclick = closeLightbox;
$('lightboxModal').onclick = (e) => {
  if (e.target === $('lightboxModal')) closeLightbox();
};
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeLightbox();
});

function applyI18n() {
  const t = I18N[state.locale];
  document.documentElement.lang = state.locale;
  $('langBtn').textContent = state.locale === 'ru' ? 'EN' : 'RU';
  $('lobbyTitle').textContent = t.lobbyTitle;
  $('disclaimerText').textContent = t.disclaimer;
  $('hostStartTitle').textContent = t.hostStartTitle;
  $('techniqueLabel').textContent = t.techniqueLabel;
  $('deckLabel').textContent = t.deckLabel;
  $('promptLabel').textContent = t.promptLabel;
  $('createRoomBtn').textContent = t.createRoom;
  $('guestJoinTitle').textContent = t.guestJoinTitle;
  $('inviteInputLabel').textContent = t.inviteInputLabel;
  $('aliasLabel').textContent = t.aliasLabel;
  $('consentLabel').textContent = t.consentLabel;
  $('joinRoomBtn').textContent = t.join;
  $('promptHeading').textContent = t.promptHeading;
  $('openPickHeading').textContent = t.openPickHeading;
  $('viewSelectedOpenBtn').textContent = t.viewImage;
  $('placeOpenBtn').textContent = t.placeOpen;
  $('privateActionsHeading').textContent = t.privateActionsHeading;
  $('drawClosedBtn').textContent = t.drawClosed;
  $('privateNoticeText').title = t.privateHistoryHint;
  $('privateHeading').textContent = t.privateHeading;
  $('summaryHeading').textContent = t.summaryHeading;
  $('saveSummaryBtn').textContent = t.saveSummary;
  $('localNotesHeading').textContent = t.localNotesHeading;
  $('leaveBtn').textContent = t.leave;
  $('copyInviteBtn').textContent = t.copy;
  $('rotateInviteBtn').textContent = t.rotate;
  $('approveBtn').textContent = t.approve;
  $('rejectBtn').textContent = t.reject;
  $('endBtn').textContent = t.end;
  $('lightboxCloseBtn').textContent = t.closeModal;
  if (state.snapshot) {
    $('pauseBtn').textContent = state.snapshot.state === 'paused' ? t.resume : t.pause;
  }
}

function populateDeckSelects(preferredDeckId) {
  if (!state.catalog) return;
  const deckSel = $('deckSelect');
  const openDeckSel = $('openDeckSelect');
  const prevLobbyDeck = deckSel.value;
  deckSel.innerHTML = '';
  openDeckSel.innerHTML = '';
  for (const [id, d] of Object.entries(state.catalog.decks)) {
    const label = `${localizedDeckTitle(id, d.title)} (${d.cards.length})`;
    if (d.type === 'image') {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = label;
      deckSel.appendChild(opt);
    }
    const o2 = document.createElement('option');
    o2.value = id;
    o2.textContent = label;
    openDeckSel.appendChild(o2);
  }
  if (state.catalog.decks[prevLobbyDeck]?.type === 'image') {
    deckSel.value = prevLobbyDeck;
  }
  const targetOpen = preferredDeckId && state.catalog.decks[preferredDeckId]
    ? preferredDeckId
    : openDeckSel.options[0]?.value;
  if (targetOpen) openDeckSel.value = targetOpen;
}

// A redraw replaces the controls. Follow the same object and action, never
// its list index. If a lightbox is open, repair its return target instead.
const focusKeys = new WeakMap();

function rememberCardFocus(container, fallback) {
  const current = state.modalReturnFocus || document.activeElement;
  const key = container.contains(current) && focusKeys.get(current);
  return () => {
    if (!key) return;
    const controls = container.querySelectorAll('button, [tabindex]');
    const next = Array.from(controls).find(el => focusKeys.get(el) === key) || fallback;
    if (state.modalReturnFocus === current) state.modalReturnFocus = next;
    else if (document.activeElement === document.body) next.focus({ preventScroll: true });
  };
}

function populateOpenGallery() {
  if (!state.catalog) return;
  const deckId = $('openDeckSelect').value;
  const deck = state.catalog.decks[deckId];
  const gallery = $('openCardGallery');
  const restore = rememberCardFocus(gallery, $('openDeckSelect'));
  gallery.innerHTML = '';
  const cards = deck?.cards || [];
  if (!cards.some((c) => c.id === state.selectedCardId)) {
    state.selectedCardId = cards[0]?.id || null;
  }
  for (const c of cards) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `gallery-item${c.id === state.selectedCardId ? ' selected' : ''}`;
    btn.setAttribute('aria-pressed', String(c.id === state.selectedCardId));
    const altText = c.alt?.[state.locale] || '';
    const label = c.text ? c.text[state.locale] : getCardCaption(c);
    appendCardVisual(btn, { src: c.src, svg: c.svg, alt: altText });
    const txt = document.createElement('div');
    txt.textContent = label;
    btn.appendChild(txt);
    btn.onclick = () => {
      state.selectedCardId = c.id;
      populateOpenGallery();
    };
    focusKeys.set(btn, c.id);
    gallery.appendChild(btn);
  }
  $('viewSelectedOpenBtn').disabled = !state.selectedCardId;
  restore();
}

function populateZones(techniqueId) {
  const tech = state.catalog?.techniques?.[techniqueId];
  const zones = tech?.positions || [{ id: 'free', label: { ru: 'Свободный стол', en: 'Free board' } }];
  const bar = $('zonesBar');
  bar.innerHTML = '';
  const sel = $('openZoneSelect');
  const prevVal = sel.value;
  sel.innerHTML = '';
  for (const z of zones) {
    const pill = document.createElement('span');
    pill.className = 'zone-pill';
    pill.textContent = z.label[state.locale];
    bar.appendChild(pill);
    const opt = document.createElement('option');
    opt.value = z.id;
    opt.textContent = z.label[state.locale];
    sel.appendChild(opt);
  }
  if (zones.some((z) => z.id === prevVal)) sel.value = prevVal;
}

function fitBoardScale() {
  const frame = document.querySelector('.board-frame');
  const board = $('board');
  if (!frame || !board) return;
  const avail = frame.clientWidth || 844;
  const scale = Math.min(1, avail / 844);
  board.style.transform = `scale(${scale})`;
  frame.style.height = `${Math.round(520 * scale)}px`;
}

async function initCatalog() {
  const res = await fetch('/api/catalog', { cache: 'no-store' });
  state.catalog = await res.json();

  if (state.catalog.deckNotice?.[state.locale]) {
    $('lobbyNotice').textContent = state.catalog.deckNotice[state.locale];
  }

  const techSel = $('techniqueSelect');
  techSel.innerHTML = '';
  for (const [id, t] of Object.entries(state.catalog.techniques)) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = t.title[state.locale];
    techSel.appendChild(opt);
  }

  populateDeckSelects();
  $('openDeckSelect').onchange = () => {
    state.userDeckOverride = $('openDeckSelect').value;
    populateOpenGallery();
  };
  populateOpenGallery();
  populateZones(techSel.value);
  applyI18n();
}

function clearLocalSessionView(noticeText) {
  if (state.eventSource) {
    state.eventSource.close();
    state.eventSource = null;
  }
  if (state.pollTimer) {
    clearInterval(state.pollTimer);
    state.pollTimer = null;
  }
  state.snapshot = null;
  state.roomId = null;
  state.role = null;
  state.userDeckOverride = null;
  state.initializedRoomDeck = null;
  closeLightbox();
  $('summaryArea').value = '';
  $('localNotesArea').value = '';
  $('privateList').innerHTML = '';
  $('board').innerHTML = '';
  $('roomPhase').textContent = '';
  $('roomPanel').hidden = true;
  $('lobbyPanel').hidden = false;
  $('leaveBtn').hidden = true;
  $('pauseBtn').hidden = true;
  $('endBtn').hidden = true;
  $('lobbyNotice').textContent = noticeText || '';
}

function formatErrorMessage(locale, code) {
  const t = I18N[locale] || I18N.ru;
  if (code && t[`err_${code}`]) return t[`err_${code}`];
  return locale === 'en' ? 'Action could not be completed.' : 'Действие не выполнено.';
}

async function postAction(type, extra = {}) {
  const res = await fetch(`/api/rooms/${state.roomId}/actions?role=${state.role}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      mutationId: crypto.randomUUID(),
      expectedRevision: state.snapshot?.sharedRevision,
      type,
      ...extra
    })
  });
  const data = await res.json();
  if (!res.ok) {
    $('roomFeedback').textContent = formatErrorMessage(state.locale, data.error);
  } else {
    $('roomFeedback').textContent = '';
  }
  return data;
}

function connectEvents() {
  if (state.eventSource) state.eventSource.close();
  const es = new EventSource(`/api/rooms/${state.roomId}/events?role=${state.role}`);
  state.eventSource = es;

  es.addEventListener('state', (ev) => {
    state.snapshot = JSON.parse(ev.data);
    state.locale = state.snapshot.locale || state.locale;
    renderRoom();
  });

  es.addEventListener('private_update', (ev) => {
    if (!state.snapshot) return;
    const payload = JSON.parse(ev.data);
    state.snapshot.privateItems = payload.privateItems || [];
    renderPrivateList();
  });

  es.addEventListener('room_closed', () => {
    clearLocalSessionView(I18N[state.locale].closedNotice);
  });
}

function renderPrivateList() {
  const snap = state.snapshot;
  if (!snap) return;
  const privList = $('privateList');
  const restore = rememberCardFocus(privList, $('drawClosedBtn'));
  privList.innerHTML = '';
  for (const item of snap.privateItems || []) {
    const card = document.createElement('div');
    card.className = 'private-card';
    appendCardVisual(card, item);

    const caption = document.createElement('div');
    caption.className = 'muted';
    caption.textContent = getCardCaption(item);

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'btn btn-ghost';
    viewBtn.textContent = I18N[state.locale].viewImage;
    viewBtn.onclick = () => openLightbox(item, getCardCaption(item), viewBtn);

    const revealBtn = document.createElement('button');
    revealBtn.type = 'button';
    revealBtn.className = 'btn btn-primary';
    revealBtn.textContent = I18N[state.locale].reveal;
    revealBtn.onclick = () => postAction('reveal_private', { objectId: item.id, position: $('openZoneSelect').value });

    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'btn btn-ghost';
    skipBtn.textContent = I18N[state.locale].skip;
    skipBtn.onclick = () => postAction('return_object', { objectId: item.id });

    focusKeys.set(viewBtn, item.id + ':view');
    focusKeys.set(revealBtn, item.id + ':share');
    focusKeys.set(skipBtn, item.id + ':skip');
    card.append(caption, viewBtn, revealBtn, skipBtn);
    privList.appendChild(card);
  }
  restore();
}

function renderRoom() {
  const snap = state.snapshot;
  if (!snap) return;
  $('lobbyPanel').hidden = true;
  $('roomPanel').hidden = false;

  if (state.initializedRoomDeck !== snap.roomId) {
    state.initializedRoomDeck = snap.roomId;
    state.userDeckOverride = null;
  }
  const activeDeckId = state.userDeckOverride || snap.deckId;
  populateDeckSelects(activeDeckId);
  populateOpenGallery();
  populateZones(snap.techniqueId);
  applyI18n();

  const isHost = state.role === 'host';
  $('pauseBtn').hidden = !isHost;
  $('endBtn').hidden = !isHost;
  $('leaveBtn').hidden = isHost;
  $('saveSummaryBtn').hidden = !isHost;
  $('summaryArea').readOnly = !isHost;
  $('inviteBox').hidden = !isHost;

  $('roomStateText').textContent = `Room ${snap.roomId.slice(0, 8)} · rev ${snap.sharedRevision}`;
  $('clientStatusText').textContent = snap.client
    ? `Client: ${snap.client.alias} (${snap.client.connected ? 'online' : 'offline'})`
    : 'Client: —';
  $('privateNoticeText').textContent = I18N[state.locale].privateNotice;

  if (isHost && snap.pendingClient) {
    $('pendingBox').hidden = false;
    $('pendingAlias').textContent = `${I18N[state.locale].pendingJoin}: ${snap.pendingClient.alias}`;
  } else {
    $('pendingBox').hidden = true;
  }

  $('activePrompt').textContent = snap.prompt;
  if (document.activeElement !== $('summaryArea')) {
    $('summaryArea').value = snap.sharedSummary || '';
  }

  renderPrivateList();

  const board = $('board');
  const restore = rememberCardFocus(board, board);
  board.innerHTML = '';
  for (const obj of snap.sharedObjects || []) {
    const el = document.createElement('div');
    el.className = `board-card${obj.isOwner ? '' : ' foreign'}`;
    el.tabIndex = 0;
    el.style.left = `${obj.x}px`;
    el.style.top = `${obj.y}px`;
    el.style.zIndex = String(obj.zIndex || 1);
    appendCardVisual(el, obj);

    const cap = document.createElement('div');
    cap.className = 'caption';
    cap.textContent = `${obj.position} · ${getCardCaption(obj)}`;
    el.appendChild(cap);

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'btn btn-ghost';
    viewBtn.textContent = I18N[state.locale].viewImage;
    viewBtn.onclick = (e) => {
      e.stopPropagation();
      openLightbox(obj, getCardCaption(obj), viewBtn);
    };
    el.appendChild(viewBtn);

    if (obj.label) {
      const lbl = document.createElement('div');
      lbl.className = 'label';
      lbl.textContent = obj.label;
      el.appendChild(lbl);
    }

    if (obj.isOwner) {
      el.onpointerdown = (e) => {
        if (e.target === viewBtn) return;
        state.dragging = { objectId: obj.id, startX: e.clientX, startY: e.clientY, origX: obj.x, origY: obj.y };
        el.setPointerCapture(e.pointerId);
      };
      el.onpointermove = (e) => {
        if (!state.dragging || state.dragging.objectId !== obj.id) return;
        const nx = Math.max(0, Math.min(720, state.dragging.origX + (e.clientX - state.dragging.startX)));
        const ny = Math.max(0, Math.min(400, state.dragging.origY + (e.clientY - state.dragging.startY)));
        el.style.left = `${nx}px`;
        el.style.top = `${ny}px`;
      };
      el.onpointerup = (e) => {
        if (!state.dragging || state.dragging.objectId !== obj.id) return;
        const nx = Math.max(0, Math.min(720, state.dragging.origX + (e.clientX - state.dragging.startX)));
        const ny = Math.max(0, Math.min(400, state.dragging.origY + (e.clientY - state.dragging.startY)));
        state.dragging = null;
        postAction('move_shared', { objectId: obj.id, x: nx, y: ny });
      };
      el.onkeydown = (e) => {
        if (e.target !== el || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        const step = 16;
        if (e.key === 'ArrowRight') postAction('move_shared', { objectId: obj.id, x: obj.x + step, y: obj.y });
        if (e.key === 'ArrowLeft') postAction('move_shared', { objectId: obj.id, x: obj.x - step, y: obj.y });
        if (e.key === 'ArrowDown') postAction('move_shared', { objectId: obj.id, x: obj.x, y: obj.y + step });
        if (e.key === 'ArrowUp') postAction('move_shared', { objectId: obj.id, x: obj.x, y: obj.y - step });
      };
      el.ondblclick = () => {
        const nextLabel = window.prompt(state.locale === 'ru' ? 'Надпись к карте:' : 'Card label:', obj.label || '');
        if (nextLabel !== null) postAction('set_label', { objectId: obj.id, label: nextLabel });
      };
    }

    focusKeys.set(el, obj.id);
    focusKeys.set(viewBtn, obj.id + ':view');
    board.appendChild(el);
  }
  fitBoardScale();
  restore();

  // Keep room identifiers, revisions and card details out of the live region.
  const phase = $('roomPhase');
  const text = snap.state === 'paused' ? I18N[state.locale].phasePaused : I18N[state.locale].phaseActive;
  if (phase.textContent !== text) phase.textContent = text;
}

window.addEventListener('resize', fitBoardScale);

$('createRoomBtn').onclick = async () => {
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      locale: state.locale,
      techniqueId: $('techniqueSelect').value,
      deckId: $('deckSelect').value,
      prompt: $('promptInput').value
    })
  });
  const data = await res.json();
  state.role = 'host';
  state.roomId = data.roomId;
  state.userDeckOverride = null;
  $('inviteValue').textContent = `${data.roomId}#${data.inviteToken}`;
  connectEvents();
};

$('joinRoomBtn').onclick = async () => {
  if (!$('consentCheckbox').checked) {
    $('lobbyNotice').textContent = I18N[state.locale].consentErr;
    return;
  }
  const [roomId, inviteToken] = $('inviteInput').value.trim().split('#');
  const res = await fetch(`/api/rooms/${roomId}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      inviteToken,
      alias: $('aliasInput').value.trim() || 'Guest',
      consentAccepted: true
    })
  });
  const data = await res.json();
  if (!res.ok) {
    $('lobbyNotice').textContent = formatErrorMessage(state.locale, data.error);
    return;
  }
  $('lobbyNotice').textContent = I18N[state.locale].pendingJoin;
  if (state.pollTimer) clearInterval(state.pollTimer);
  state.pollTimer = setInterval(async () => {
    const stRes = await fetch(`/api/rooms/${roomId}/join/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Pending-Token': data.pendingToken },
      cache: 'no-store',
      body: JSON.stringify({})
    });
    const st = await stRes.json();
    if (st.state === 'rejected' || !stRes.ok) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
      $('lobbyNotice').textContent = I18N[state.locale].rejectedJoin;
      return;
    }
    if (st.state === 'approved') {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
      state.role = 'client';
      state.roomId = roomId;
      state.userDeckOverride = null;
      connectEvents();
    }
  }, 1000);
};

$('viewSelectedOpenBtn').onclick = () => {
  const deckId = $('openDeckSelect').value;
  const deck = state.catalog?.decks?.[deckId];
  const card = deck?.cards?.find((c) => c.id === state.selectedCardId);
  if (!card) return;
  const item = {
    src: card.src,
    svg: card.svg,
    text: card.text?.[state.locale],
    alt: card.alt?.[state.locale] || ''
  };
  openLightbox(item, card.text?.[state.locale] || getCardCaption(card), $('viewSelectedOpenBtn'));
};

$('placeOpenBtn').onclick = () => postAction('place_open_card', {
  deckId: $('openDeckSelect').value,
  cardId: state.selectedCardId,
  position: $('openZoneSelect').value,
  x: 100,
  y: 100
});
$('drawClosedBtn').onclick = () => postAction('draw_private', { deckId: $('openDeckSelect').value, position: $('openZoneSelect').value });
$('undoBtn').onclick = () => postAction('undo');
$('redoBtn').onclick = () => postAction('redo');
$('saveSummaryBtn').onclick = () => postAction('set_summary', { summary: $('summaryArea').value });
$('approveBtn').onclick = () => fetch(`/api/rooms/${state.roomId}/join/decide?role=host`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ approve: true })
});
$('rejectBtn').onclick = () => fetch(`/api/rooms/${state.roomId}/join/decide?role=host`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ approve: false })
});
$('rotateInviteBtn').onclick = async () => {
  const res = await fetch(`/api/rooms/${state.roomId}/invite/rotate?role=host`, { method: 'POST' });
  const inv = await res.json();
  if (inv.token) $('inviteValue').textContent = `${state.roomId}#${inv.token}`;
};
$('copyInviteBtn').onclick = () => navigator.clipboard?.writeText($('inviteValue').textContent);
$('leaveBtn').onclick = async () => {
  await fetch(`/api/rooms/${state.roomId}/leave?role=client`, { method: 'POST' });
  clearLocalSessionView(I18N[state.locale].closedNotice);
};
$('pauseBtn').onclick = () => fetch(`/api/rooms/${state.roomId}/pause?role=host`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ paused: state.snapshot?.state !== 'paused' })
});
$('endBtn').onclick = () => {
  if (!window.confirm(I18N[state.locale].confirmClose)) return;
  fetch(`/api/rooms/${state.roomId}/close?role=host`, { method: 'POST' });
};
$('langBtn').onclick = async () => {
  const next = state.locale === 'ru' ? 'en' : 'ru';
  state.locale = next;
  applyI18n();
  populateDeckSelects(state.userDeckOverride || state.snapshot?.deckId);
  populateOpenGallery();
  if (state.snapshot) renderRoom();
  if (state.roomId && state.role) {
    await fetch(`/api/rooms/${state.roomId}/locale?role=${state.role}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ locale: next })
    });
  }
};

(async () => {
  await initCatalog();
  const sessRes = await fetch('/api/session/current', { cache: 'no-store' });
  if (sessRes.ok) {
    const sess = await sessRes.json();
    state.role = sess.role;
    state.roomId = sess.roomId;
    state.snapshot = sess.snapshot;
    state.locale = sess.snapshot.locale || state.locale;
    renderRoom();
    connectEvents();
  }
})();
