import { expect, test } from "bun:test";
import type {
	CustomEditor,
	ExtensionAPI,
	ExtensionContext,
	KeybindingsManager as HostKeybindingsManager,
	SessionStartEvent,
} from "@earendil-works/pi-coding-agent";
import { initTheme } from "@earendil-works/pi-coding-agent";
import draftRescue, { DraftRescueEditor } from "../src/index.ts";

type EditorArgs = ConstructorParameters<typeof CustomEditor>;
// These real host components are not runtime exports of the package root.
const hostEntry = import.meta.resolve("@earendil-works/pi-coding-agent");
const { KeybindingsManager } = (await import(
	new URL("./core/keybindings.js", hostEntry).href
)) as { KeybindingsManager: typeof HostKeybindingsManager };
const { WorkingStatusIndicator } = (await import(
	new URL("./modes/interactive/components/status-indicator.js", hostEntry).href
)) as {
	WorkingStatusIndicator: new (
		tui: EditorArgs[0],
		message: string,
	) => NonNullable<Parameters<CustomEditor["setWorkingStatusIndicator"]>[0]>;
};
const plain = (text: string) => text;
const theme: EditorArgs[1] = {
	borderColor: plain,
	selectList: {
		selectedPrefix: plain,
		selectedText: plain,
		description: plain,
		scrollInfo: plain,
		noMatch: plain,
	},
};
// Only rendering is exercised; no terminal is started or written to.
const tui = {
	terminal: { rows: 30, columns: 80 },
	requestRender() {},
} as EditorArgs[0];
const UP = "\x1b[A";
const DOWN = "\x1b[B";
const CLEAR = "\x03";

function fixture(
	bindings: ConstructorParameters<typeof KeybindingsManager>[0] = {},
) {
	const editor = new DraftRescueEditor(
		tui,
		theme,
		new KeybindingsManager(bindings),
	);
	// Same public action the interactive host wires to app.clear.
	editor.onAction("app.clear", () => editor.setText(""));
	editor.render(80);
	return editor;
}

function clearDraft(editor: CustomEditor, text: string) {
	editor.setText(text);
	editor.handleInput(CLEAR);
	expect(editor.getText()).toBe("");
}

test("recovers the latest cleared draft without sending it", () => {
	const editor = fixture();
	const sent: string[] = [];
	editor.onSubmit = (text) => sent.push(text);
	clearDraft(editor, "first draft");
	clearDraft(editor, "newer draft");
	editor.handleInput(UP);
	expect(editor.getText()).toBe("newer draft");
	expect(sent).toEqual([]);
});

test("restores expanded large paste content and submits it intact", () => {
	const editor = fixture();
	const pasted = "a pasted line\n".repeat(25);
	editor.handleInput(`\x1b[200~${pasted}\x1b[201~`);
	const expected = editor.getExpandedText();
	expect(editor.getText()).toContain("[paste #");
	editor.handleInput(CLEAR);
	editor.handleInput(UP);
	expect(editor.getExpandedText()).toBe(expected);
	expect(editor.getText()).not.toContain("[paste #");
	let sent = "";
	editor.onSubmit = (text) => {
		sent = text;
	};
	editor.handleInput("\r");
	expect(sent).toBe(expected.trim());
});

test("Down dismisses an unchanged restoration and Up can recover it again", () => {
	const editor = fixture();
	clearDraft(editor, "draft");
	editor.handleInput(UP);
	editor.handleInput(DOWN);
	expect(editor.getText()).toBe("");
	editor.handleInput(UP);
	expect(editor.getText()).toBe("draft");
});

test("editing a restored draft makes Down normal again", () => {
	const editor = fixture();
	clearDraft(editor, "draft");
	editor.handleInput(UP);
	editor.handleInput("!");
	editor.handleInput(DOWN);
	expect(editor.getText()).toBe("draft!");
});

test("programmatic replacement is never dismissed as a restored draft", () => {
	const editor = fixture();
	clearDraft(editor, "draft");
	editor.handleInput(UP);
	editor.setText("replacement");
	editor.handleInput(DOWN);
	expect(editor.getText()).toBe("replacement");
});

test("normal history remains available after recovery", () => {
	const editor = fixture();
	editor.addToHistory("older submitted prompt");
	clearDraft(editor, "draft");
	editor.handleInput(UP);
	editor.handleInput("\x01"); // Home: enter normal history from line start.
	editor.handleInput(UP);
	expect(editor.getText()).toBe("older submitted prompt");
	editor.handleInput(DOWN);
	expect(editor.getText()).toBe("draft");
});

test("does not replace nonempty input with a saved draft", () => {
	const editor = fixture();
	clearDraft(editor, "saved");
	editor.setText("current");
	editor.handleInput(UP);
	expect(editor.getText()).toBe("current");
});

test("empty Ctrl+C preserves the saved draft", () => {
	const editor = fixture();
	clearDraft(editor, "saved");
	editor.handleInput(CLEAR);
	editor.handleInput(UP);
	expect(editor.getText()).toBe("saved");
});

test("Ctrl+C that does not clear the composer does not save a new draft", () => {
	const editor = fixture();
	clearDraft(editor, "saved");
	editor.onAction("app.clear", () => {});
	editor.setText("copied, not cleared");
	editor.handleInput(CLEAR);
	editor.setText("");
	editor.handleInput(UP);
	expect(editor.getText()).toBe("saved");
});

test("multiline and wrapped restored drafts retain cursor navigation", () => {
	for (const text of ["first\nsecond", "a long wrapped draft ".repeat(15)]) {
		const editor = fixture();
		editor.render(20);
		clearDraft(editor, text);
		editor.handleInput(UP);
		editor.handleInput(UP);
		const before = editor.getCursor();
		editor.handleInput(DOWN);
		expect(editor.getText()).toBe(text);
		expect(editor.getCursor()).not.toEqual(before);
	}
});

test("custom clear and recall bindings use the host keybinding manager", () => {
	const editor = fixture({
		"app.clear": "alt+c",
		"tui.editor.historyPrevious": "alt+p",
		"tui.editor.historyNext": "alt+n",
	});
	editor.setText("custom draft");
	editor.handleInput("\x1bc");
	expect(editor.getText()).toBe("");
	editor.handleInput("\x1bp");
	expect(editor.getText()).toBe("custom draft");
	editor.handleInput("\x1bn");
	expect(editor.getText()).toBe("");
});

test("paste chunks that resemble arrow keys do not trigger rescue", () => {
	const editor = fixture();
	clearDraft(editor, "saved");
	editor.handleInput("\x1b[200~");
	editor.handleInput(UP);
	expect(editor.getText()).toBe("");
	editor.handleInput("\x1b[201~");
	expect(editor.getText()).not.toContain("saved");
});

test("new editors do not inherit drafts", () => {
	clearDraft(fixture(), "private draft");
	const editor = fixture();
	editor.handleInput(UP);
	expect(editor.getText()).toBe("");
});

test("entry point installs only in TUI mode, with status in the top border", async () => {
	let start:
		| ((event: SessionStartEvent, ctx: ExtensionContext) => unknown)
		| undefined;
	draftRescue({
		on(event: string, handler: typeof start) {
			if (event === "session_start") start = handler;
		},
	} as ExtensionAPI);
	expect(start).toBeDefined();
	for (const mode of ["tui", "rpc", "print"] as const) {
		let editor: CustomEditor | undefined;
		await start?.(
			{ reason: "startup" } as SessionStartEvent,
			{
				mode,
				ui: {
					setEditorComponent(factory) {
						editor = factory?.(
							tui,
							theme,
							new KeybindingsManager(),
						) as CustomEditor;
					},
				},
			} as ExtensionContext,
		);
		if (mode !== "tui") {
			expect(editor).toBeUndefined();
			continue;
		}
		if (!editor) throw new Error("Editor not installed");
		expect(editor.embedWorkingStatus).toBe(true);
		initTheme("dark", false);
		const status = new WorkingStatusIndicator(tui, "Working...");
		try {
			editor.setWorkingStatusIndicator(status);
			for (const width of [20, 40, 80]) {
				expect(editor.render(width)[0]).toContain("Working...");
			}
			editor.setWorkingStatusIndicator(undefined);
			expect(editor.render(80)[0]).not.toContain("Working...");
		} finally {
			status.dispose();
		}
	}
});
