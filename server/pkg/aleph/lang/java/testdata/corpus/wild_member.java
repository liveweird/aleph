// A member type that not every version of a type from outside has: neither it nor the type of the
// package of the same name is certain below a class that takes that type over.
package shop.member;

import org.assertj.core.api.Condition;

class Wanted extends Condition<String> {
    Status status;
}
