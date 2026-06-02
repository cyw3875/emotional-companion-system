package cn.cuc.edu.class11.dto;

import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserDTO {
    private String userId;
    private String nickname;
    private String password;
    private String bio;
    private String avatar;
    private String relationStage;
}
