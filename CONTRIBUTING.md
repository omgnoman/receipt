# Contributing

Ideas, problems and small fixes are welcome.

- **Something looked wrong?** [Open an issue](https://github.com/omgnoman/receipt/issues/new/choose) with your message and the reply. Remove anything private first.
- **A bigger change?** Open an issue before you start, so we can agree on it.

## Try your change

```
claude --plugin-dir path/to/receipt
claude plugin validate path/to/receipt
```

Then run `node tests/run.js`. It starts real chats on your own account, so it counts toward your usage.

The whole add-on is `hooks/receipt.js`. `node tests/run.js quick` checks it without starting a chat.
