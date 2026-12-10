using System.IO.Compression;
using System.Security;
using System.Text;

namespace StaySpace.Infrastructure.Services;

/// <summary>
/// Generates RFC-4180 CSV and standards-compliant OOXML (.xlsx) spreadsheets with
/// spreadsheet formula-injection neutralization (=, +, -, @, tab, CR).
/// </summary>
public static class SpreadsheetExportHelper
{
    public static string SanitizeFormulaCell(string? raw)
    {
        var v = raw ?? string.Empty;
        if (v.Length > 0 && (v[0] == '=' || v[0] == '+' || v[0] == '-' || v[0] == '@' || v[0] == '\t' || v[0] == '\r'))
        {
            return "'" + v;
        }
        return v;
    }

    public static string EscapeCsvCell(string? raw)
    {
        var safe = SanitizeFormulaCell(raw);
        return $"\"{safe.Replace("\"", "\"\"")}\"";
    }

    public static string StripIllegalXmlChars(string? raw)
    {
        if (string.IsNullOrEmpty(raw)) return string.Empty;
        var sb = new StringBuilder(raw.Length);
        foreach (var ch in raw)
        {
            if (ch == '\t' || ch == '\n' || ch == '\r' || (ch >= 0x20 && ch <= 0xD7FF) || (ch >= 0xE000 && ch <= 0xFFFD))
            {
                sb.Append(ch);
            }
        }
        return sb.ToString();
    }

    public static byte[] BuildXlsx(string sheetName, IReadOnlyList<string> headers, IReadOnlyList<IReadOnlyList<string>> rows)
    {
        var cleanSheetName = string.IsNullOrWhiteSpace(sheetName)
            ? "Report"
            : new string(StripIllegalXmlChars(sheetName).Where(c => c is not ('[' or ']' or ':' or '*' or '?' or '/' or '\\')).Take(31).ToArray());

        using var ms = new MemoryStream();
        using (var zip = new ZipArchive(ms, ZipArchiveMode.Create, leaveOpen: true))
        {
            WriteEntry(zip, "[Content_Types].xml",
                """<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>""");

            WriteEntry(zip, "_rels/.rels",
                """<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>""");

            WriteEntry(zip, "xl/workbook.xml",
                $"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="{SecurityElement.Escape(cleanSheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>""");

            WriteEntry(zip, "xl/_rels/workbook.xml.rels",
                """<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>""");

            var sb = new StringBuilder(4096);
            sb.Append("""<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>""");

            AppendRow(sb, 1, headers);
            for (int r = 0; r < rows.Count; r++)
            {
                AppendRow(sb, r + 2, rows[r]);
            }

            sb.Append("</sheetData></worksheet>");
            WriteEntry(zip, "xl/worksheets/sheet1.xml", sb.ToString());
        }

        return ms.ToArray();
    }

    private static void AppendRow(StringBuilder sb, int rowIndex, IReadOnlyList<string> cells)
    {
        sb.Append($"<row r=\"{rowIndex}\">");
        for (int c = 0; c < cells.Count; c++)
        {
            var colRef = ColumnIndexToLetters(c) + rowIndex;
            var safeVal = SecurityElement.Escape(StripIllegalXmlChars(SanitizeFormulaCell(cells[c]))) ?? string.Empty;
            sb.Append($"<c r=\"{colRef}\" t=\"inlineStr\"><is><t>{safeVal}</t></is></c>");
        }
        sb.Append("</row>");
    }

    private static string ColumnIndexToLetters(int index)
    {
        var result = string.Empty;
        int n = index + 1;
        while (n > 0)
        {
            n--;
            result = (char)('A' + (n % 26)) + result;
            n /= 26;
        }
        return result;
    }

    private static void WriteEntry(ZipArchive zip, string path, string content)
    {
        var entry = zip.CreateEntry(path, CompressionLevel.Optimal);
        using var writer = new StreamWriter(entry.Open(), new UTF8Encoding(false));
        writer.Write(content);
    }
}
