export default {
  devIndicators: false,
  outputFileTracingIncludes: { "/api/analyze": ["./public/types/*.png"] },
  async headers() {
    return [
      {
        source: "/duet",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
    ];
  },
};
