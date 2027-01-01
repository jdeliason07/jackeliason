// On the public Daily Matrix, Settings looks after the board itself: a copy to keep, a copy to open, and erasing it.
// It stands in for the private board's iPhone keys, so it keeps that module's name and shape.
import {erase, lastCopy, openCopy, saveCopy} from './board.js'

export function createWidgetPanel() {
  const $ = id => document.getElementById(id)
  const show = () => { $('copy-note').textContent = `It’s kept only in this browser. ${lastCopy()}` }
  $('copy-save').addEventListener('click', () => {
    saveCopy()
    show()
  })
  $('copy-open').addEventListener('change', async event => {
    const [file] = event.target.files
    event.target.value = ''
    const problem = file ? await openCopy(file) : ''
    if (problem) $('copy-note').textContent = problem
  })
  $('copy-erase').addEventListener('click', erase)
  show()
  return {close: show}
}
