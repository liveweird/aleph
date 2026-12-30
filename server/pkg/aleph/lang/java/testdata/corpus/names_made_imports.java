// Which annotations are those of Lombok where whole packages of it are imported.
package shop.made.imports;

import lombok.*;
import lombok.experimental.*;
import org.springframework.beans.factory.annotation.Value;
import shop.other.Getter;

class Settings {
    @Value("${shop.name}")
    private String name;

    @Getter
    private String region;
}

@Data
class Wild {
    private String code;
}

@Data
@Accessors(chain = true)
class Chained {
    private String code;
}

@Data
class Tolerated {
    private String code;

    @Tolerate
    void setCode(int code) {}
}
