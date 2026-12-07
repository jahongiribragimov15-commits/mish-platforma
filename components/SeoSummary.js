// Маълумот юклангунча сервердан келган матн кўрсатилади — Google уни ҳам ўқийди.
export default function SeoSummary({ summary }) {
  return (
    <article className="seo-summary card-soft">
      <h1>{summary.title}</h1>
      {summary.price && <p><strong>{summary.price}</strong></p>}
      {summary.place && <p>📍 {summary.place}</p>}
      {summary.text && <p>{summary.text}</p>}
    </article>
  )
}
