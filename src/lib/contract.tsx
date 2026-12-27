import { Fragment } from "react";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { Terms } from "./contract-text";

const s = StyleSheet.create({
  page: { padding: 56, fontSize: 11, lineHeight: 1.55, fontFamily: "Helvetica", color: "#222" },
  title: { fontSize: 22, fontFamily: "Helvetica-Bold", marginBottom: 18, lineHeight: 1.2 },
  h: { fontFamily: "Helvetica-Bold", fontSize: 12.5, marginTop: 12, marginBottom: 3 },
  p: { marginBottom: 6 },
  foot: { position: "absolute", bottom: 28, left: 56, right: 56, fontSize: 9, color: "#888", textAlign: "center" },
  label: { position: "absolute", left: "10%", fontSize: 10, color: "#666" },
  line: { position: "absolute", left: "10%", width: "45%", borderBottom: "1pt solid #999" },
});

/** Percent coordinates on the signature page. The PDF and the e-signature fields both use them. */
export const FIELDS = {
  SIGNATURE: { positionX: 10, positionY: 30, width: 45, height: 7 },
  NAME: { positionX: 10, positionY: 43, width: 45, height: 4 },
  DATE: { positionX: 10, positionY: 53, width: 45, height: 4 },
} as const;

export async function contractPdf(title: string, text: string, terms: Terms) {
  let pages = 0;
  const Footer = () => <Text style={s.foot} fixed render={({ pageNumber, totalPages }) => {
    if (totalPages) pages = totalPages;
    return `Page ${pageNumber} of ${totalPages}`;
  }} />;
  const pdf = await renderToBuffer(
    <Document title={title}>
      <Page size="A4" style={s.page}>
        <Text style={s.title}>{title}</Text>
        {text.split(/\n+/).filter(Boolean).map((l, i) =>
          l.startsWith("# ") ? <Text key={i} style={s.h} minPresenceAhead={40}>{l.slice(2)}</Text> : <Text key={i} style={s.p}>{l}</Text>)}
        <Footer />
      </Page>
      <Page size="A4" style={s.page}>
        <Text style={s.title}>Signature</Text>
        <Text>Signed for {terms.legal_name} by its authorized representative. Issued by {terms.agency}.</Text>
        {(["SIGNATURE", "NAME", "DATE"] as const).map((k) => {
          const f = FIELDS[k];
          return <Fragment key={k}>
            <View style={[s.line, { top: `${f.positionY + f.height}%` }]} />
            <Text style={[s.label, { top: `${f.positionY + f.height + 0.5}%` }]}>{k[0] + k.slice(1).toLowerCase()}</Text>
          </Fragment>;
        })}
        <Footer />
      </Page>
    </Document>);
  return { pdf, pages };
}
