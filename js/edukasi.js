/**
 * Page Controller: edukasi-tips.html
 */
document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('.tip-tab');
  const cards = document.querySelectorAll('.tip-card-col');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const filter = tab.dataset.filter;
      tabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');

      cards.forEach((card) => {
        if (filter === 'all' || card.dataset.category === filter) {
          card.classList.remove('d-none');
        } else {
          card.classList.add('d-none');
        }
      });
    });
  });
});
