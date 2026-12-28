/** Sends. */
export function send(
    // the message
    message: {
        text: string,
        to?: string[],
    },
    kind:
        | "a"
        | "b",
    done: ( x: number ) => void,
): Map< string, Array<number> > {
    return new Map();
}
type Either<A, B = string>
    = A extends B
        ? keyof A
        : readonly B[];
