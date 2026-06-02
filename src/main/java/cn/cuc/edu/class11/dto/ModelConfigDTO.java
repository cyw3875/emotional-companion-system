package cn.cuc.edu.class11.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ModelConfigDTO {
    private String userId;
    private String baseUrl;
    private String apiKey;
    private String model;
}
