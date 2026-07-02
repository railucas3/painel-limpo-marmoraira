Configuração de Email (SMTP)

O envio de e-mails usa `nodemailer` e requer um arquivo `email_config.json` na raiz do projeto com as credenciais do servidor SMTP.

Você tem duas opções:

1) Editar `email_config.json` manualmente
- Copie `email_config.example.json` para `email_config.json` e preencha com suas credenciais.

2) Usar a UI do app (próxima melhoria)
- No momento, é possível salvar as configurações programaticamente via IPC exposto (`getEmailConfig` / `saveEmailConfig`). Vou adicionar uma UI se desejar.

Exemplo de `email_config.json`:

```
{
  "from": "Seu Nome <seu-email@provedor.com>",
  "transport": {
    "host": "smtp.exemplo.com",
    "port": 587,
    "secure": false,
    "auth": {
      "user": "seu-usuario",
      "pass": "sua-senha"
    }
  }
}
```

Notas:
- Para Gmail, você pode usar `host: "smtp.gmail.com"` e `secure: true` com porta 465, ou porta 587 com `secure: false` e STARTTLS.
- Serviços que exigem OAuth2 (Gmail com 2FA) requerem configuração adicional no `transport`.
- Depois de preencher o arquivo, gere um orçamento no aplicativo e clique em "Enviar por Email" para testar (o anexo será o PDF gerado).
