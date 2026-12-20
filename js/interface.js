document.body.insertAdjacentHTML("beforeend", `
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
window.addEventListener("load", () =>
        document.fonts
          .load("16px Title")
          .then(() => {
            document.documentElement.style.fontFamily =
              "Title, Arial, sans-serif";
          })
          .catch(() => {}),
      );
