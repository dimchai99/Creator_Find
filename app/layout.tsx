import "./globals.css";
export const metadata = {
  title: "창작자 도감",
  description: "사주와 글로 발견하는 창작의 언어",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
