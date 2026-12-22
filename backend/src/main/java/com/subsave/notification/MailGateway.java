package com.subsave.notification;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Service;

@Service
public class MailGateway {
  private final JavaMailSenderImpl sender = new JavaMailSenderImpl();
  private final String host, from;

  public MailGateway(
      @Value("${SMTP_HOST:}") String host,
      @Value("${SMTP_PORT:587}") int port,
      @Value("${SMTP_USER:}") String user,
      @Value("${SMTP_PASSWORD:}") String password,
      @Value("${SMTP_FROM:noreply@subsave.local}") String from) {
    this.host = host;
    this.from = from;
    sender.setHost(host);
    sender.setPort(port);
    sender.setUsername(user);
    sender.setPassword(password);
    sender.getJavaMailProperties().setProperty("mail.smtp.auth", String.valueOf(!user.isBlank()));
    sender.getJavaMailProperties().setProperty("mail.smtp.starttls.enable", "true");
    sender.getJavaMailProperties().setProperty("mail.smtp.starttls.required", "true");
    sender.getJavaMailProperties().setProperty("mail.smtp.connectiontimeout", "5000");
    sender.getJavaMailProperties().setProperty("mail.smtp.timeout", "5000");
    sender.getJavaMailProperties().setProperty("mail.smtp.writetimeout", "5000");
  }

  public boolean configured() {
    return !host.isBlank();
  }

  public void send(String to, String title, String body) {
    if (!configured()) throw new IllegalStateException("SMTP not configured");
    var message = new SimpleMailMessage();
    message.setFrom(from);
    message.setTo(to);
    message.setSubject(title);
    message.setText(body);
    sender.send(message);
  }
}
