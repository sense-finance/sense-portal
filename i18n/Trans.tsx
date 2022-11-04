/** @jsxImportSource theme-ui */
import copy from "@/locales/en.json"
import { PropsWithChildren } from "react";

interface TransProps {
    id?: string
}

export function Trans({ id, children }: PropsWithChildren<TransProps>): JSX.Element {
    // As you can see, this component is horribly dumb! Don't put anything
    // other than a string as a child and expect good things to happen.
    const copyId = id || children as string
    return <span dangerouslySetInnerHTML={{ __html: copy[copyId] }}></span>
}