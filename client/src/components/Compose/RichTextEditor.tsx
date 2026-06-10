import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit  from '@tiptap/starter-kit';
import Underline   from '@tiptap/extension-underline';
import Link        from '@tiptap/extension-link';
import styles      from '../../styles/RichTextEditor.module.css';

interface Props {
  value:    string;
  onChange: (html: string) => void;
}

export default function RichTextEditor({ onChange }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
    ],
    content: '',
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  if (!editor) return null;

  const btn = (action: () => boolean, label: string, active?: boolean) => (
    <button
      type="button"
      onClick={() => action()}
      className={`${styles.toolBtn} ${active ? styles.active : ''}`}
    >
      {label}
    </button>
  );

  return (
    <div className={styles.wrapper}>
      <div className={styles.toolbar}>
        {btn(() => editor.chain().focus().toggleBold().run(),      'B',  editor.isActive('bold'))}
        {btn(() => editor.chain().focus().toggleItalic().run(),    'I',  editor.isActive('italic'))}
        {btn(() => editor.chain().focus().toggleUnderline().run(), 'U',  editor.isActive('underline'))}
        {btn(() => editor.chain().focus().toggleStrike().run(),    'S̶',  editor.isActive('strike'))}
        {btn(() => editor.chain().focus().toggleBulletList().run(),'• List', editor.isActive('bulletList'))}
        {btn(() => editor.chain().focus().toggleOrderedList().run(),'1. List', editor.isActive('orderedList'))}
        <button
          type="button"
          className={styles.toolBtn}
          onClick={() => {
            const url = window.prompt('Enter URL');
            if (url) editor.chain().focus().setLink({ href: url }).run();
          }}
        >
          Link
        </button>
        {btn(() => editor.chain().focus().unsetLink().run(), 'Unlink')}
      </div>
      <EditorContent editor={editor} className={styles.editor} />
    </div>
  );
}