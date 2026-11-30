import {
	CustomEditor,
	type ExtensionAPI,
} from "@earendil-works/pi-coding-agent";

type RescueState =
	| { kind: "empty" }
	| { kind: "saved" | "restored"; text: string };

export class DraftRescueEditor extends CustomEditor {
	private rescue: RescueState = { kind: "empty" };
	private receivingPaste = false;
	private readonly rescueKeys: ConstructorParameters<typeof CustomEditor>[2];

	constructor(...args: ConstructorParameters<typeof CustomEditor>) {
		super(args[0], args[1], args[2], { ...args[3], embedWorkingStatus: true });
		this.rescueKeys = args[2];
	}

	override setText(text: string): void {
		if (this.rescue.kind === "restored") this.rescue = { kind: "empty" };
		super.setText(text);
	}

	override handleInput(data: string): void {
		// Bracketed paste chunks are content, even when they look like keys.
		if (data.includes("\x1b[200~")) this.receivingPaste = true;
		if (this.receivingPaste) {
			if (data.includes("\x1b[201~")) this.receivingPaste = false;
			super.handleInput(data);
			this.forgetChangedRestoration();
			return;
		}

		this.forgetChangedRestoration();

		if (this.rescueKeys.matches(data, "app.clear")) {
			const text = this.getExpandedText();
			super.handleInput(data);
			// Save only if Pi actually cleared the draft, not when copying or exiting.
			if (text && !this.getText()) this.rescue = { kind: "saved", text };
			return;
		}

		const keys = this.rescueKeys;
		if (!this.isShowingAutocomplete()) {
			const up =
				keys.matches(data, "tui.editor.cursorUp") ||
				keys.matches(data, "tui.editor.historyPrevious");
			if (up && !this.getText() && this.rescue.kind === "saved") {
				const text = this.rescue.text;
				this.setText(text);
				this.rescue = { kind: "restored", text: this.getExpandedText() };
				return;
			}

			const down =
				keys.matches(data, "tui.editor.cursorDown") ||
				keys.matches(data, "tui.editor.historyNext");
			const cursor = this.getCursor();
			const lines = this.getLines();
			const atEnd =
				cursor.line === lines.length - 1 && cursor.col === lines.at(-1)?.length;
			if (down && atEnd && this.rescue.kind === "restored") {
				const text = this.rescue.text;
				this.setText("");
				this.rescue = { kind: "saved", text };
				return;
			}
		}

		super.handleInput(data);
		this.forgetChangedRestoration();
	}

	private forgetChangedRestoration(): void {
		if (
			this.rescue.kind === "restored" &&
			this.getExpandedText() !== this.rescue.text
		) {
			this.rescue = { kind: "empty" };
		}
	}
}

export default function draftRescue(pi: ExtensionAPI): void {
	pi.on("session_start", (_event, ctx) => {
		if (ctx.mode !== "tui") return;
		ctx.ui.setEditorComponent(
			(tui, theme, keybindings) =>
				new DraftRescueEditor(tui, theme, keybindings),
		);
	});
}
