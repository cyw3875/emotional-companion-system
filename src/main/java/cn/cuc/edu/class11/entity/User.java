package cn.cuc.edu.class11.entity;

import javax.persistence.Entity;
import javax.persistence.Id;
import javax.persistence.GeneratedValue;
import javax.persistence.GenerationType;
import javax.persistence.Table;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

@Data
@Entity
@Table(name = "user")
@NoArgsConstructor
@AllArgsConstructor
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    private String userId;
    
    private String nickname;
    
    private String password;
    
    private String bio;
    
    private String avatar;
    
    private String relationStage;
    
    private String birthday;
    
    private String zodiac;
    
    private String gender;
    
    private Integer age;
}