package com.subsave.controller;

import jakarta.servlet.http.HttpServletRequest;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.TimeUnit;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class ReceiptController {
  final Api api;

  public ReceiptController(Api api) {
    this.api = api;
  }

  @PostMapping("/api/receipts/extract")
  Map<String, Object> extract(@RequestParam("file") MultipartFile file, HttpServletRequest req)
      throws Exception {
    api.user(req);
    if (file.isEmpty() || file.getSize() > 5 * 1024 * 1024)
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Receipt must be between 1 byte and 5 MB");
    byte[] bytes = file.getBytes();
    String text = "";
    String type = "";
    if (bytes.length >= 5
        && new String(bytes, 0, 5, java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-")) {
      type = "PDF";
      try (var pdf = Loader.loadPDF(bytes)) {
        if (pdf.getNumberOfPages() > 10)
          throw new ResponseStatusException(
              HttpStatus.BAD_REQUEST, "Use a receipt with at most 10 pages");
        text = new PDFTextStripper().getText(pdf);
        if (text.isBlank())
          throw new ResponseStatusException(
              HttpStatus.UNPROCESSABLE_ENTITY,
              "Scanned PDFs require manual entry. Upload a PNG or JPEG for OCR.");
      } catch (ResponseStatusException e) {
        throw e;
      } catch (Exception e) {
        throw new ResponseStatusException(
            HttpStatus.BAD_REQUEST, "PDF could not be read. Use manual entry.");
      }
    } else if ((bytes.length > 3
            && bytes[0] == (byte) 0xff
            && bytes[1] == (byte) 0xd8
            && bytes[2] == (byte) 0xff)
        || (bytes.length > 8
            && bytes[0] == (byte) 0x89
            && bytes[1] == 'P'
            && bytes[2] == 'N'
            && bytes[3] == 'G')) {
      type = "Image";
      Path dir = Files.createTempDirectory("subsave-receipt-");
      try {
        Path input = dir.resolve("receipt"),
            base = dir.resolve("result"),
            log = dir.resolve("ocr.log");
        Files.write(input, bytes);
        Process proc;
        try {
          proc =
              new ProcessBuilder("tesseract", input.toString(), base.toString())
                  .redirectErrorStream(true)
                  .redirectOutput(log.toFile())
                  .start();
        } catch (java.io.IOException e) {
          throw new ResponseStatusException(
              HttpStatus.SERVICE_UNAVAILABLE,
              "Tesseract OCR is not installed. Use manual entry or upload a text-based PDF.");
        }
        if (!proc.waitFor(20, TimeUnit.SECONDS)) {
          proc.destroyForcibly();
          proc.waitFor();
          throw new ResponseStatusException(
              HttpStatus.UNPROCESSABLE_ENTITY, "OCR timed out. Use manual entry.");
        }
        if (proc.exitValue() != 0)
          throw new ResponseStatusException(
              HttpStatus.UNPROCESSABLE_ENTITY, "Image could not be read. Use manual entry.");
        text = Files.readString(dir.resolve("result.txt"));
      } finally {
        try (var paths = Files.walk(dir)) {
          for (var p : paths.sorted(Comparator.reverseOrder()).toList()) Files.deleteIfExists(p);
        }
      }
    } else
      throw new ResponseStatusException(
          HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Only PDF, PNG and JPEG receipt files are accepted");
    if (text.length() > 30000) text = text.substring(0, 30000);
    var amount =
        java.util.regex.Pattern.compile(
                "(?i)(?:total|amount paid|paid)[^0-9]{0,30}([0-9,]+(?:\\.[0-9]{1,2})?)")
            .matcher(text);
    return Map.of(
        "text",
        text,
        "amount",
        amount.find() ? amount.group(1).replace(",", "") : "",
        "format",
        type,
        "message",
        "Review every extracted field. Nothing has been saved.");
  }
}
