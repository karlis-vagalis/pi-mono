# Draft Rescue

Recover a draft accidentally cleared with Ctrl+C.
- Press **↑** in an empty composer to restore the most recently cleared draft.
- Press **↓** at the end of an unchanged restored draft to dismiss it. **↑** brings it back.
- Edit the restored draft and ↓ returns to normal navigation.
- Other ↑/↓ presses keep Pi's normal cursor movement and history behavior.
  Custom bindings for those actions work too.

Large pasted blocks are restored as full text, not broken paste markers.
Working messages and spinners stay in the composer's top border.

## Install

Install the collection from the [repository root](../../README.md#install), or,
after the package's first release:

```bash
pi install npm:@karlis-vagalis/pi-draft-rescue
```

Remove `pi-prompt-restore` before enabling this extension:

```bash
pi remove npm:pi-prompt-restore
```

Run `/reload` after changing extensions.

## Limits

Only the most recently cleared draft is kept, in memory for the current editor.
It is not saved across restarts, reloads, or editor replacement. Restoring does
not submit the draft or add it to prompt history.

This extension replaces the composer using Pi's `CustomEditor` API. Do not
combine it with another extension that replaces the composer; only one can win.
It does not recover clipboard images.

## License

[MIT](LICENSE)
