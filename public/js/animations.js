document.addEventListener("DOMContentLoaded", () => {
  // ==========================================
  // 1. INISIALISASI DARK MODE TOGGLE
  // ==========================================
  const htmlElement = document.documentElement;
  const darkModeToggle = document.getElementById("darkModeToggle");

  // Cek preferensi tersimpan sebelumnya
  if (
    localStorage.getItem("theme") === "dark" ||
    (!("theme" in localStorage) &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  ) {
    htmlElement.classList.add("dark");
  }

  // Event listener saat tombol dark mode diklik
  if (darkModeToggle) {
    darkModeToggle.addEventListener("click", () => {
      if (htmlElement.classList.contains("dark")) {
        htmlElement.classList.remove("dark");
        localStorage.setItem("theme", "light");
      } else {
        htmlElement.classList.add("dark");
        localStorage.setItem("theme", "dark");
      }
    });
  }

  // ==========================================
  // 2. INISIALISASI LENIS SMOOTH SCROLL
  // ==========================================
  if (typeof Lenis !== "undefined") {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    // Integrasi Lenis dengan GSAP ScrollTrigger
    if (typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined") {
      gsap.registerPlugin(ScrollTrigger);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    }
  }

  // ==========================================
  // 3. ANIMASI MASUK HALAMAN (GSAP)
  // ==========================================
  if (typeof gsap !== "undefined") {
    gsap.from(".gsap-reveal", {
      y: 24,
      opacity: 0,
      duration: 0.8,
      stagger: 0.12,
      ease: "power3.out",
    });

    // Animasi berbasis ScrollTrigger untuk kartu/section bawah
    gsap.utils.toArray(".gsap-scroll").forEach((el) => {
      gsap.from(el, {
        scrollTrigger: {
          trigger: el,
          start: "top 85%",
          toggleActions: "play none none reverse",
        },
        y: 30,
        opacity: 0,
        duration: 0.7,
        ease: "power2.out",
      });
    });
  }

  // ==========================================
  // 4. ANIMASI HOVER INTERAKTIF (Motion One)
  // ==========================================
  if (window.Motion) {
    const { animate } = window.Motion;
    document.querySelectorAll(".motion-hover").forEach((btn) => {
      btn.addEventListener("mouseenter", () => {
        animate(btn, { scale: 1.02, y: -2 }, { duration: 0.2 });
      });
      btn.addEventListener("mouseleave", () => {
        animate(btn, { scale: 1, y: 0 }, { duration: 0.2 });
      });
    });
  }
});
