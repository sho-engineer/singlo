// ブラウザ用のファイルには曲の旋律（notes）と和音（chords）を入れない。
// 入れてしまうと、画面の制限を外すだけで対象外の曲を歌えてしまうため、サーバーが権限を確かめて渡す。
import { defineConfig } from "vite";
const ID = "\0singlo-song-list";
export default defineConfig({
  plugins: [
    {
      name: "singlo-song-list",
      enforce: "pre",
      resolveId: (id) => (/(^|\/)songdata\.js$/.test(id) ? ID : null),
      async load(id) {
        if (id !== ID) return null;
        const { songs } = await import("./songdata.js");
        return "export const songs = " + JSON.stringify(songs.map(({ notes, chords, ...rest }) => rest));
      },
    },
  ],
});
