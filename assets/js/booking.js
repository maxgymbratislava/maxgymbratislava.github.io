// The official widget enables SimplyBook's iframe session handling and resizing.
(() => {
  const container = document.getElementById('maxgym-booking');
  if (!container) return;

  // A loaded iframe can still be an empty 150px document. Only show it after
  // SimplyBook has applied a real content height. The four HTML links work
  // independently of the SDK, its resize messages, and third-party cookies.
  const revealWhenSized = () => {
    const frame = container.querySelector('iframe');
    if (!frame) return;
    frame.title = container.dataset.title;
    if (!(frame.style.height || frame.hasAttribute('height')) ||
        frame.getBoundingClientRect().height <= 160) return;
    container.removeAttribute('data-await-size');
    observer.disconnect();
  };
  const observer = new MutationObserver(revealWhenSized);

  const mount = () => {
    observer.observe(container, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['height', 'style'] });
    new SimplybookWidget({
      container_id: container.id,
      widget_type: 'iframe',
      url: 'https://maxgymbratislava.simplybook.it',
      theme: 'default',
      // Existing SimplyBook "Mocco" appearance, verified on 26 October 2026.
      theme_settings: {
        timeline_hide_unavailable: '1',
        hide_past_days: '0',
        timeline_show_end_time: '0',
        timeline_modern_display: 'as_slots',
        sb_base_color: '#BE0B18',
        display_item_mode: 'block',
        booking_nav_bg_color: '#0A0908',
        body_bg_color: '#F7F7F7',
        sb_logo_image: '',
        sb_logo_image_mode: 'company-logo-and-name',
        sb_background_image: '',
        sb_background_image_mode: 'cover',
        sb_background_image_position: 'center',
        sb_review_image: '',
        dark_font_color: '#171718',
        light_font_color: '#FFFFFF',
        btn_color_1: '#BC0816',
        main_page_mode: 'default',
        sb_company_label_color: '#FFFFFF',
        hide_img_mode: 1,
        show_sidebar: '1',
        sb_busy: '#c7b3b3',
        sb_available: '#60656b'
      }
    });
    revealWhenSized();
  };
  // Match the site's mobile navigation, including low, wide touch phones.
  const mobile = window.matchMedia(
    '(max-width: 820px), (pointer: coarse) and (hover: none) and (orientation: landscape) and (max-height: 500px)'
  );
  // Only the SDK can finish a return from an earlier embedded checkout.
  // Leave its existing callback untouched, even if the screen is now narrow.
  const returning = Boolean(new URL(location.href).searchParams.get('sbwc'));
  let started = false;
  const update = () => {
    // Keep an existing desktop session intact across resizes. Never reload the frame.
    container.hidden = mobile.matches && !returning;
    if (container.hidden) return;
    if (started) return revealWhenSized();
    if (typeof SimplybookWidget === 'function') {
      started = true;
      try { mount(); } catch { observer.disconnect(); }
      return;
    }
    if (document.getElementById('simplybook-sdk')) return;
    const sdk = document.createElement('script');
    sdk.id = 'simplybook-sdk';
    sdk.async = true;
    sdk.src = 'https://simplybook.me/v2/widget/widget.js';
    sdk.addEventListener('load', update, { once: true });
    document.head.append(sdk);
  };
  if (mobile.addEventListener) mobile.addEventListener('change', update);
  else mobile.addListener(update);
  update();
})();
