/** An image preset value that names a built-in photo; the widget shows the real file through asset() while rendering. */
export const standIn = (asset: string) =>
  `data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20id='${asset}'/%3E`;
