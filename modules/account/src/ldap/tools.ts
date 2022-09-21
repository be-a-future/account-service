export const conditionally =
  <Props, A, B>(cond: (props: Props) => boolean, t: (props: Props) => A, f: (props: Props) => B) =>
  (props: Props): A | B =>
    cond(props) ? t(props) : f(props);
