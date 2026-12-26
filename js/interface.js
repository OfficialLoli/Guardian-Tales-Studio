document.body.insertAdjacentHTML("beforeend", `
    <div id="loading" role="status" hidden>
      <div class="sky"></div>
      <div class="atlas">
        <div class="sigil" aria-hidden="true">
          <div class="compass"></div>
          <div class="volumes">
            <img data-cover="assets/ui/ic_collection_book_00.png" alt="">
            <img data-cover="assets/ui/book_news.svg" alt="">
            <img data-cover="assets/ui/book_lore.svg" alt="">
            <img data-cover="assets/ui/ic_collection_book_01.png" alt="">
          </div>
        </div>
        <div class="caption">Guardian Tales Studio</div>
        <div class="meter" role="progressbar" aria-label="Загрузка данных" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div></div></div>
        <div class="count"><span>Открываем каталог…</span><b>0%</b></div>
      </div>
    </div>
    <button id="sound" type="button">
      <svg
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      >
        <path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3Z" />
        <path class="on" d="M16 8q4 4 0 8M19 5q7 7 0 14" />
        <path class="off" d="m16 9 6 6m0-6-6 6" />
      </svg>
    </button>
    <dialog id="equipment" aria-label="Просмотр оружия">
      <section></section>
      <form method="dialog"><button>Закрыть</button></form>
    </dialog>
    <dialog id="guide" aria-label="Помощь">
      <form method="dialog">Помощь<button aria-label="Закрыть">×</button></form>
      <section>
        <h3>Навык Цепи</h3>
        <video
          preload="none"
          loop
          muted
          playsinline
          disablepictureinpicture
          disableremoteplayback
          tabindex="-1"
        ></video>
        <p>- Можно использовать Навык Цепи на врагах с травмами.</p>
        <p>
          - Герои могут открыть свои оригинальные навыки цепи, от пробуждения.
        </p>
        <p>
          - Каждый навык Цепи требует определенных исходных травм и вызывает
          соединительные травмы. Инициирующие заболевания активируют Навык Цепи,
          а соединительные травмы активируются Навыком Цепи.
        </p>
        <p>
          - Связывающие травмы становятся следующими исходными травмами, которые
          затем инициируют следующий Навык Цепи.
        </p>
        <h3>Используй навыка цепи</h3>
        <p>
          - Когда команда состоит из героев с одинаковыми комбинациями, вы
          можете инициировать Навык Цепи до 4 раз.
        </p>
        <p>
          - Навык Цепи может быть начат только тогда, когда враги больны/ранены.
        </p>
        <p>
          - Некоторые Навыки Цепи могут быть инициированы независимо от типов
          повреждений
        </p>
      </section>
    </dialog>
    <dialog id="light">
      <form method="dialog"><button aria-label="Закрыть">×</button></form>
      <img alt="Новость" />
    </dialog>
`);
document.fonts.ready.then(() =>
        document.fonts
          .load("16px Title")
          .then(() => {
            document.documentElement.style.fontFamily =
              "Title, Arial, sans-serif";
          })
          .catch(() => {}),
      );
